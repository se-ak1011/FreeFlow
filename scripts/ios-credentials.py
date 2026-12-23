"""Creates the iOS signing setup on Expo for a build profile, without a terminal.

`eas build` cannot create the first signing setup by itself: it asks questions. This runs
`eas credentials:configure-build` in a pseudo-terminal and answers only the questions listed in
ANSWERS. Any other question stops it, so it can never revoke a certificate or create a second one.

GitHub shows the logs of public repositories to everyone, so this prints problems and its own
progress, not the full output, which includes the Apple team's name.

Usage: python3 scripts/ios-credentials.py <command> [arguments]
"""

import os
import pty
import re
import select
import signal
import sys
import time

ANSWERS = [
    ("Reuse this distribution certificate?", "Using the distribution certificate already on Expo"),
    ("Generate a new Apple Provisioning Profile?", "Creating a provisioning profile"),
    ("Would you like to reuse the original profile?", "Updating the existing provisioning profile"),
]
IDLE_SECONDS = float(os.environ.get("IDLE_SECONDS", "120"))
ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b[()][A-Z0-9]|\r")
PROBLEM = re.compile(r"error|fail|unable|invalid|denied|forbidden|unauthori|expired|maximum|limit|agreement", re.I)


def main():
    pid, terminal = pty.fork()
    if pid == 0:
        os.execvp(sys.argv[1], sys.argv[1:])

    pending, output, stopped = "", "", None
    last_output = time.monotonic()
    while True:
        ready, _, _ = select.select([terminal], [], [], 1)
        if ready:
            try:
                data = os.read(terminal, 65536)
            except OSError:
                break
            if not data:
                break
            text = ANSI.sub("", data.decode("utf-8", "replace"))
            pending += text
            output += text
            last_output = time.monotonic()
            continue

        # Nothing new for a second: the command is working, or waiting for an answer.
        if re.search(r"\(Y/n\)\s*$|\(y/N\)\s*$|›\s*$", pending):
            # Only the last question counts: answered ones are printed again above it.
            question = re.split(r"(?:^|\s)\? ", pending)[-1].strip()
            match = next((a for a in ANSWERS if a[0] in question and question.endswith("(Y/n)")), None)
            if not match:
                stopped = f"Stopped at a question this script does not answer: {question}"
                break
            print(match[1], flush=True)
            os.write(terminal, b"y")
            pending = ""
        elif time.monotonic() - last_output > IDLE_SECONDS:
            stopped = "Stopped: no output for too long"
            break

    if stopped:
        os.kill(pid, signal.SIGKILL)
    _, status = os.waitpid(pid, 0)
    code = os.waitstatus_to_exitcode(status)
    if stopped or code != 0:
        for line in dict.fromkeys(l.strip() for l in output.splitlines()):
            if PROBLEM.search(line):
                print(line)
        print(f"::error::{stopped or f'The command failed with exit code {code}'}")
        return 1
    print("The signing setup is ready.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
