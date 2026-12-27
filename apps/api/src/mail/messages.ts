export interface MailMessage {
  subject: string;
  text: string;
  html: string;
}

/**
 * The password reset mail.
 *
 * Plain text first: it is what a client that blocks HTML shows, and what a
 * person who needs the link reads. The link is the only thing in the message
 * that has to survive intact, so the HTML around it is minimal.
 */
export const passwordResetMessage = (link: string): MailMessage => {
  return {
    subject: 'איפוס הסיסמה שלכם ב״שלנו״',
    text: [
      'קיבלנו בקשה לאיפוס הסיסמה בחשבון שלכם ב״שלנו״.',
      '',
      'לקביעת סיסמה חדשה, פתחו את הקישור:',
      link,
      '',
      'הקישור תקף לשעה אחת ומתבטל לאחר השימוש.',
      'אם לא ביקשתם לאפס סיסמה, אפשר להתעלם מהודעה זו — הסיסמה שלכם לא השתנתה.',
    ].join('\n'),
    html: `
      <div dir="rtl" lang="he" style="font-family: Heebo, Arial, sans-serif; color: #26352F; line-height: 1.7;">
        <p>קיבלנו בקשה לאיפוס הסיסמה בחשבון שלכם ב״שלנו״.</p>
        <p>
          <a href="${link}" style="display: inline-block; background: #21483C; color: #FAF7F0; padding: 10px 22px; border-radius: 8px; text-decoration: none;">
            קביעת סיסמה חדשה
          </a>
        </p>
        <p style="color: #6b7269; font-size: 13px;">
          הקישור תקף לשעה אחת ומתבטל לאחר השימוש.<br />
          אם לא ביקשתם לאפס סיסמה, אפשר להתעלם מהודעה זו — הסיסמה שלכם לא השתנתה.
        </p>
      </div>
    `.trim(),
  };
};

export interface InvitationMessageInput {
  familyName: string;
  inviterName: string;
  link: string;
}

/** Family names, display names and titles are typed by people, so they are escaped. */
export const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

/**
 * The family invitation.
 *
 * The recipient may not have an account yet: the link leads to a page that
 * explains the invitation, then to sign-in or sign-up with the invited address
 * already filled in.
 */
export const invitationMessage = ({
  familyName,
  inviterName,
  link,
}: InvitationMessageInput): MailMessage => {
  const family = escapeHtml(familyName);
  const inviter = escapeHtml(inviterName);

  return {
    subject: `${inviterName} הזמין/ה אתכם למשפחה ב״שלנו״`,
    text: [
      `${inviterName} הזמין/ה אתכם להצטרף למשפחה ״${familyName}״ ב״שלנו״ — אפליקציית ניהול החיים המשפחתית.`,
      '',
      'לפתיחת ההזמנה:',
      link,
      '',
      'אם אין לכם חשבון, אפשר להירשם מאותו קישור עם הכתובת שאליה נשלחה ההזמנה.',
      'ההזמנה תקפה שבעה ימים.',
      'אם ההזמנה לא מוכרת לכם, אפשר להתעלם מהודעה זו.',
    ].join('\n'),
    html: `
      <div dir="rtl" lang="he" style="font-family: Heebo, Arial, sans-serif; color: #26352F; line-height: 1.7;">
        <p>${inviter} הזמין/ה אתכם להצטרף למשפחה ״${family}״ ב״שלנו״.</p>
        <p>
          <a href="${link}" style="display: inline-block; background: #21483C; color: #FAF7F0; padding: 10px 22px; border-radius: 8px; text-decoration: none;">
            פתיחת ההזמנה
          </a>
        </p>
        <p style="color: #6b7269; font-size: 13px;">
          אין לכם חשבון? אפשר להירשם מאותו קישור עם הכתובת שאליה נשלחה ההזמנה.<br />
          ההזמנה תקפה שבעה ימים. אם היא לא מוכרת לכם, אפשר להתעלם מהודעה זו.
        </p>
      </div>
    `.trim(),
  };
};

export interface WelcomeMessageInput {
  displayName: string;
  inviteLink: string;
  appLink: string;
}

export const welcomeMessage = ({
  displayName,
  inviteLink,
  appLink,
}: WelcomeMessageInput): MailMessage => {
  const name = escapeHtml(displayName);

  return {
    subject: 'ברוכים הבאים ל־shlanu',
    text: [
      `שלום ${displayName}, ברוכים הבאים ל־shlanu.`,
      '',
      'shlanu מרכז את ניהול הבית במקום אחד: יומן משפחתי משותף, רשימת קניות שמתעדכנת בזמן אמת, משימות, תקציב ביתי ומעקב אחר שגרת התינוק.',
      '',
      'המערכת עובדת הכי טוב יחד. זה קישור ההזמנה האישי שלכם להזמנת בן או בת הזוג למשפחה:',
      inviteLink,
      'הקישור חד־פעמי ותקף שבעה ימים. אל תעבירו אותו לאדם אחר.',
      '',
      'לכניסה למערכת:',
      appLink,
      '',
      'שאלות? אפשר לכתוב לנו ל־support@shlanu.com.',
      'ההודעה נשלחה כי נפתח חשבון בכתובת זו. זו הודעת שירות חד־פעמית, לא דיוור שיווקי.',
    ].join('\n'),
    html: `
      <div dir="rtl" lang="he" style="font-family: Heebo, Arial, sans-serif; color: #26352F; line-height: 1.7;">
        <p>שלום ${name}, ברוכים הבאים ל־shlanu.</p>
        <p>shlanu מרכז את ניהול הבית במקום אחד: יומן משפחתי משותף, רשימת קניות שמתעדכנת בזמן אמת, משימות, תקציב ביתי ומעקב אחר שגרת התינוק.</p>
        <p>המערכת עובדת הכי טוב יחד. הזמינו את בן או בת הזוג למשפחה:</p>
        <p>
          <a href="${inviteLink}" style="display: inline-block; background: #21483C; color: #FAF7F0; padding: 10px 22px; border-radius: 8px; text-decoration: none;">
            הזמנת בן או בת הזוג
          </a>
        </p>
        <p style="color: #6b7269; font-size: 13px;">
          הקישור חד־פעמי ותקף שבעה ימים. אל תעבירו אותו לאדם אחר.<br />
          לכניסה למערכת: <a href="${appLink}">${appLink}</a><br />
          שאלות? support@shlanu.com<br />
          ההודעה נשלחה כי נפתח חשבון בכתובת זו. זו הודעת שירות חד־פעמית, לא דיוור שיווקי.
        </p>
      </div>
    `.trim(),
  };
};
