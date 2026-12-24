import type { Language } from './strings';

/**
 * The privacy page, in the structure of the template's (the owner's standard). The words are
 * the owner's: a change is approved before it ships, and every fact is checked against the
 * code (SECURITY.md). `**bold**` and `` `code` `` are the only marks.
 */
export interface PrivacyPage {
  summary: string;
  sections: {
    heading: string;
    text?: string;
    table?: { head: string[]; rows: string[][] };
    list?: string[];
  }[];
  updated: string;
}

const SUPPORT = '`my-apps-support@googlegroups.com`';

const he: PrivacyPage = {
  summary:
    'האתר חינמי ולא מסחרי. ההתחברות היא עם Google, ובשרת נשמר מזהה חד־כיווני (מגובב) של החשבון — ללא שם מ־Google, ללא כתובת מייל, ללא תמונה, ללא עוגיות, ללא פרסומות וללא כלי מעקב.',
  sections: [
    {
      heading: '1. מפעיל האתר ויצירת קשר',
      text: `האתר מופעל כיוזמה פרטית וחינמית ללא כוונת רווח ("מפעיל האתר"). ליצירת קשר בנושאי פרטיות: ${SUPPORT}`,
    },
    {
      heading: '2. מסירת מידע מרצון',
      text: 'אין חובה חוקית למסור לנו מידע. כדי לשחק צריך להתחבר ולהצטרף לקבוצה.',
    },
    {
      heading: '3. איזה מידע נשמר ולכמה זמן',
      table: {
        head: ['סוג מידע', 'פירוט ומטרה', 'מיקום ותקופת שמירה'],
        rows: [
          [
            '**במכשיר שלך**',
            'שפה, התחברות ושם פרטי לברכה, הקבוצה המוצגת, ניחוש בתהליך, טקסים שנצפו וקישורי הזמנה שיצרת',
            'בדפדפן שלך בלבד (`localStorage`), עד שתמחק',
          ],
          [
            '**חשבון מחובר (Google)**',
            'מזהה חשבון מגובב, אסימון התחברות מגובב ומועדי פעילות ותפוגה — לזיהוי החשבון',
            'שרתי Cloudflare (D1). נמחק לפי בקשתך או אוטומטית לאחר 24 חודשים ללא פעילות (התחברות פגה לאחר שנה)',
          ],
          [
            '**הקבוצות והמשחק**',
            'שם הקבוצה, השם שבחרת בה, התפקיד והניחושים שלך',
            'שרתי Cloudflare (D1), עד למחיקת החשבון או הקבוצה (ראו סעיף 7)',
          ],
          [
            '**יומן הקבוצה**',
            'מי עשה מה בקבוצה (לפי השם בה), לעיון מנהלי הקבוצה',
            'שרתי Cloudflare (D1), עד שנה ולא יותר מ־1,000 רשומות',
          ],
          [
            '**פנייה במייל**',
            'כתובת המייל ותוכן הפנייה — למתן מענה',
            'תיבת הפניות הפרטית של המפעיל (Google Groups, גישה לבעלים בלבד), עד לסיום המעקב או לבקשת מחיקה',
          ],
          [
            '**אבטחה ומניעת הצפה**',
            'מזהים טכניים מגובבים (IP) למניעת עומס; יומן בקשות מינימלי (שיטה, נתיב וסטטוס ללא IP וללא תוכן)',
            'שרתי Cloudflare. מזהי הגבלת הקצב נמחקים אוטומטית תוך יום; יומן הבקשות נשמר עד 7 ימים לפי Cloudflare',
          ],
        ],
      },
    },
    {
      heading: '4. התחברות עם Google',
      text: 'האתר אינו טוען סקריפטים מ־Google ואינו פונה אליה אלא בלחיצה על "התחברות". אנו מבקשים הרשאת `openid email profile`. כתובת המייל משמשת רק ברגע ההתחברות, כדי להתאים לך מקום שממתין לך בקבוצה, ואינה נשמרת (למקום שממתין כזה נשמרת כתובת מגובבת בלבד, עד ההתחברות הראשונה). השם הפרטי נשמר במכשירך בלבד (בשרת הוא ממתין לכל היותר שתי דקות, בזמן ההתחברות), ותמונת הפרופיל אינה נשמרת. השימוש במידע מ־Google מוגבל לזיהוי החשבון, בהתאם למדיניות Google API Services User Data Policy (כולל דרישות Limited Use).',
    },
    {
      heading: '5. מי רואה את המידע',
      text: 'חברי הקבוצה רואים את השם שבחרת בה, ואת הניחושים שלך לאחר שהשלב נסגר. מנהלי הקבוצה רואים גם את יומן הקבוצה.',
    },
    {
      heading: '6. ספקי תשתית והעברת מידע לחו"ל',
      text: 'המידע אינו נמכר ואינו משמש לפרסום, ומחוץ לקבוצות נגיש למפעיל האתר בלבד. לצורך התפעול האתר נעזר בספקים הבאים (ששרתיהם פועלים גם מחוץ לישראל): **GitHub Pages** (אירוח קובצי האתר — מקבלת IP בטעינה), **Cloudflare** (שרת ומסד נתונים, כולל גיבוי אוטומטי שנשמר עד 30 יום) ו־**Google** (התחברות ותיבת תמיכה). מידע יימסר לצד שלישי רק אם נידרש לכך לפי דין או צו שיפוטי.',
    },
    {
      heading: '7. הזכויות שלך ומחיקה',
      text: 'בהתאם לחוק הגנת הפרטיות, התשמ"א–1981, תוכל לעיין, לתקן ולמחוק את המידע שלך:',
      list: [
        '**התנתקות:** בהגדרות החשבון. מסיימת את ההתחברות במכשיר הנוכחי בלבד; החשבון נשאר.',
        '**מחיקת החשבון:** בהגדרות החשבון. מוחקת את החשבון, את ההתחברויות, קבוצות שאתה לבד בהן ואת מקומך בשאר הקבוצות, כולל הניחושים שלך. מי שפתח קבוצה שיש בה אחרים צריך קודם למחוק אותה.',
        '**יציאה מקבוצה, או חשבון שנמחק מחוסר פעילות:** השם והניחושים נשארים בקבוצה, כדי שההיסטוריה שלה תישאר שלמה.',
        `לעיון, לתיקון או למחיקה שאי אפשר לבצע באתר, וכן למחיקת פניות שנשלחו למייל, פנה ל־${SUPPORT}.`,
      ],
    },
    {
      heading: '8. אבטחת מידע, תחולה ועדכונים',
      text: 'אנו נוקטים אמצעי אבטחה מקובלים (HTTPS, מדיניות אבטחת תוכן, גיבוב מזהים ואסימונים עם מפתח סודי וצמצום מידע למינימום), אך אף מערכת מקוונת אינה חסינה לחלוטין. השירות ניתן בחינם וכפי שהוא (As-Is). האתר כפוף לדיני מדינת ישראל ועשוי לעדכן מדיניות זו מעת לעת.',
    },
  ],
  updated: 'עודכן לאחרונה: 24 בדצמבר 2026',
};

const en: PrivacyPage = {
  summary:
    'The site is free and not commercial. You sign in with Google, and the server keeps a one-way (hashed) identifier of the account: no name from Google, no email address, no picture, no cookies, no ads and no tracking tools.',
  sections: [
    {
      heading: '1. Who runs the site, and contact',
      text: `The site is a private, free, non-profit initiative ("the operator"). For privacy matters: ${SUPPORT}`,
    },
    {
      heading: '2. Giving information is your choice',
      text: 'You are under no legal duty to give us information. To play, you sign in and join a group.',
    },
    {
      heading: '3. What is kept, and for how long',
      table: {
        head: ['Kind of information', 'Details and purpose', 'Where, and for how long'],
        rows: [
          [
            '**On your device**',
            'Language, your sign-in and first name for a greeting, the group on show, a prediction in progress, ceremonies watched and invitation links you made',
            'In your browser only (`localStorage`), until you delete it',
          ],
          [
            '**Signed-in account (Google)**',
            'A hashed account identifier, a hashed session token, and times of activity and expiry, to recognise the account',
            'Cloudflare servers (D1). Deleted at your request, or automatically after 24 months without activity (a session expires after a year)',
          ],
          [
            '**Groups and the game**',
            'The group’s name, the name you chose in it, your role and your predictions',
            'Cloudflare servers (D1), until the account or the group is deleted (see section 7)',
          ],
          [
            '**The group’s log**',
            'Who did what in the group (by their name in it), for its managers',
            'Cloudflare servers (D1), up to a year and no more than 1,000 entries',
          ],
          [
            '**Contact by email**',
            'The email address and what was written, to answer',
            'The operator’s private support inbox (Google Groups, open to its owners only), until the matter is closed or you ask for deletion',
          ],
          [
            '**Security and flood protection**',
            'Hashed technical identifiers (IP) against overload; a minimal request log (method, path and status, without IP or content)',
            'Cloudflare servers. Rate-limit identifiers are deleted automatically within a day; the request log is kept for up to 7 days, by Cloudflare’s terms',
          ],
        ],
      },
    },
    {
      heading: '4. Signing in with Google',
      text: 'The site loads no Google scripts and contacts Google only when you press "Sign in". We ask for the `openid email profile` permission. The email address is used only at the moment of signing in, to match a place waiting for you in a group, and is not kept (for such a waiting place only a hashed address is kept, until the first sign-in). Your first name is kept on your device only (the server holds it for two minutes at most, while you sign in), and your profile picture is not kept. Information from Google is used to recognise the account only, in line with the Google API Services User Data Policy (including its Limited Use requirements).',
    },
    {
      heading: '5. Who sees the information',
      text: 'The members of a group see the name you chose in it, and your predictions once a stage has closed. Its managers also see the group’s log.',
    },
    {
      heading: '6. Service providers and transfer abroad',
      text: 'Information is not sold, is not used for advertising, and outside the groups is available to the operator only. To run, the site relies on these providers, whose servers also operate outside Israel: **GitHub Pages** (hosts the site’s files and receives your IP when they load), **Cloudflare** (server and database, with automatic backups kept for up to 30 days) and **Google** (sign-in and the support inbox). Information is given to a third party only if the law or a court order requires it.',
    },
    {
      heading: '7. Your rights, and deletion',
      text: 'Under the Israeli Protection of Privacy Law, 1981, you may see, correct and delete your information:',
      list: [
        '**Sign out:** in the account settings. Ends the session on this device only; the account stays.',
        '**Delete account:** in the account settings. Deletes the account, its sessions, the groups you are alone in and your place in other groups, with your predictions. Whoever opened a group with others in it must delete the group first.',
        '**Leaving a group, or an account deleted for being idle:** the name and predictions stay in the group, so that its history stays whole.',
        `To see, correct or delete what cannot be done on the site, or to delete email you sent, write to ${SUPPORT}.`,
      ],
    },
    {
      heading: '8. Security, governing law and updates',
      text: 'We use accepted security measures (HTTPS, a content security policy, identifiers and tokens hashed with a secret key, and as little information as possible), but no online system is completely immune. The service is free and provided as is. The site is subject to the laws of the State of Israel, and this policy may be updated from time to time.',
    },
  ],
  updated: 'Last updated: 24 December 2026',
};

export const PRIVACY: Record<Language, PrivacyPage> = { he, en };
