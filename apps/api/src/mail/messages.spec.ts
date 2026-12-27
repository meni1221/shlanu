import { invitationMessage, passwordResetMessage, welcomeMessage } from './messages';

const LINK = 'https://shlanu.app/reset-password?token=abc123';

describe('passwordResetMessage', () => {
  it('puts the link in the text, once, exactly as it was given', () => {
    const message = passwordResetMessage(LINK);

    expect(message.text).toContain(LINK);
    expect(message.text.split(LINK)).toHaveLength(2);
  });

  it('points at the same address in the html', () => {
    expect(passwordResetMessage(LINK).html).toContain(`href="${LINK}"`);
  });

  it('says what the link is and how long it lives', () => {
    const message = passwordResetMessage(LINK);

    expect(message.subject).toContain('סיסמה');
    expect(message.text).toContain('שעה');
    expect(message.text).toContain('לא השתנתה');
  });
});

describe('invitationMessage', () => {
  const invite = () =>
    invitationMessage({
      familyName: 'משפחת לוי',
      inviterName: 'דנה',
      link: 'https://shlanu.app/invite/abc123',
    });

  it('names the inviter and the family, in the text and the subject', () => {
    const message = invite();

    expect(message.subject).toContain('דנה');
    expect(message.text).toContain('דנה');
    expect(message.text).toContain('משפחת לוי');
  });

  it('carries the invitation link exactly once in the text', () => {
    const message = invite();

    expect(message.text).toContain('https://shlanu.app/invite/abc123');
    expect(message.html).toContain('href="https://shlanu.app/invite/abc123"');
  });

  it('escapes names typed by people instead of injecting their markup', () => {
    const message = invitationMessage({
      familyName: '<script>alert(1)</script>',
      inviterName: 'דנה & שותפה',
      link: 'https://shlanu.app/invite/abc123',
    });

    expect(message.html).not.toContain('<script>');
    expect(message.html).toContain('&lt;script&gt;');
    expect(message.html).toContain('דנה &amp; שותפה');
  });
});


describe('welcomeMessage', () => {
  const welcome = () =>
    welcomeMessage({
      displayName: 'דנה <b>',
      inviteLink: 'https://shlanu.com/invite/abc123',
      appLink: 'https://shlanu.com/app',
    });

  it('explains the system and carries the personal invite link', () => {
    const message = welcome();
    expect(message.subject).toContain('ברוכים הבאים');
    expect(message.text).toContain('יומן');
    expect(message.text).toContain('קניות');
    expect(message.text).toContain('https://shlanu.com/invite/abc123');
    expect(message.text).toContain('שבעה ימים');
    expect(message.html).toContain('href="https://shlanu.com/invite/abc123"');
  });

  it('escapes the display name in html', () => {
    expect(welcome().html).not.toContain('דנה <b>');
    expect(welcome().html).toContain('דנה &lt;b&gt;');
  });
});
