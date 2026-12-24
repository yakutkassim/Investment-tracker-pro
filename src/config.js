/**
 * Developer configuration: edit only this file for version, WhatsApp, payment details and reminder timing.
 * After releasing a new version, change CURRENT_APP_VERSION (and LAST_UPDATE_DATE): the 30-day countdown restarts
 * for users who install it.
 */
export const APP_CONFIG = {
  CURRENT_APP_VERSION: '1.1.0',
  LAST_UPDATE_DATE: '2026-12-22',          // date this version was released (shown in Settings)

  DEVELOPER_WHATSAPP: '255781861850',      // international format, digits only, no "+"
  DEVELOPER_EMAIL: 'info.germtech@gmail.com',

  PAYMENT_PROVIDER: 'Selcom Pay',
  PAYMENT_ACCOUNT_NAME: 'YAKUT KASSIM HARUNA',
  PAYMENT_NUMBER: '7009 8203',

  REMINDER_DAYS: 30,                       // reminder appears this many days after installing this version
  REMIND_LATER_DAYS: 3,                    // "Remind me later" hides it for this many days
  AUTO_LOCK_SECONDS: 45,                   // with a PIN set: lock again after the app was in the background this long
  TEST_INSTALL_DATE: '',                   // TESTING ONLY: e.g. '2026-10-01' simulates an old install. Leave '' in production.
};

// Message that opens in WhatsApp when the user taps UPDATE NOW / contacts the developer.
export const UPDATE_MESSAGE = 'Habari, nimetumia app yako na muda wa kupata update umefika. Naomba unitumie toleo jipya. Asante.';
