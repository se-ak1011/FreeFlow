const messages: Record<string, string> = {
  // Connecting
  invalid_invitation: 'That code isn’t valid. It may have expired or already been used, so ask for a new one.',
  own_invitation: 'That is your own code. The other person needs to enter it on their phone.',
  already_connected: 'You already share this with someone. Disconnect first, in Settings.',
  relationship_closed: 'This space was shared with someone before. The person with the code needs to start a new one first.',
  space_closed: 'You still have the space that the other person left. Leave it first, in Settings. What is only yours stays.',
  code_for_partners: 'That code is from someone who wants to share this as partners. If that’s right, choose “My partner”.',
  code_for_friends: 'That code is from a friend or housemate. If that’s right, choose “A friend or housemate”.',
  // The kids
  invalid_code: 'That code isn’t right, or it is more than 15 minutes old. Make a new one on your phone, under Kids.',
  not_enough_points: 'There aren’t enough points for this yet.',
  // Locked notes
  wrong_pin: 'That isn’t it. Try again.',
  wrong_password: 'That isn’t the password of your Free-Flow account.',
  code_needed: 'That code was too long ago. Ask for a new one.',
  too_many_tries: 'Too many wrong tries, so it stays locked for a while. Try again later.',
  // Signing in
  invalid_credentials: 'That email and password don’t match.',
  email_not_confirmed: 'Confirm your email first with the code we sent you.',
  user_already_exists: 'There is already an account with this email. Try signing in.',
  weak_password: 'Choose a stronger password, with at least 8 characters.',
  same_password: 'Choose a password you haven’t used here before.',
  otp_expired: 'That code is wrong or has expired. Request a new one.',
  email_address_not_authorized: 'Free-Flow can’t send emails yet. Use your password for now.',
  reauthentication_needed: 'You signed in a while ago. Sign out, sign in with a code, and then choose a new password.',
  over_email_send_rate_limit: 'Too many emails were sent. Wait a few minutes and try again.',
  // Photos
  camera_denied: 'Free-Flow can’t use your camera. You can allow it in your phone’s settings, or choose a photo instead.',
  photos_denied: 'Free-Flow can’t open your photos. You can allow it in your phone’s settings.',
  video_too_big: 'That video is too big: 50 MB is the most. Try a shorter one, or trim it first.',
  // Voice notes
  microphone_denied: 'Free-Flow can’t use your microphone. You can allow it in your phone’s settings.',
  recording_failed: 'Recording didn’t work this time. Try again, or type your note.',
  // Flow
  ai_not_configured: 'Flow isn’t set up yet. Its key is missing on the server.',
  ai_busy: 'Flow is busy right now. Try again in a minute.',
  ai_unavailable: 'Flow couldn’t answer this time. Your text is still here, so try again.',
  answer_lost: 'The answer got lost on the way. Try again.',
  ai_declined: 'Flow can’t help with this text. If someone is at risk, contact local emergency services or a crisis line.',
  daily_limit: 'You have reached today’s limit for Flow. It frees up again over the next 24 hours.',
  not_ready: 'Both of you need to share your answers first.',
};

export function errorMessage(error: unknown): string {
  const e = (error ?? {}) as { code?: string; message?: string };
  const known = messages[e.code ?? ''] ?? messages[e.message ?? ''];
  if (known) return known;
  if (/network|fetch/i.test(e.message ?? '')) return 'No connection. Check your internet and try again.';
  return 'Something went wrong. Please try again.';
}
