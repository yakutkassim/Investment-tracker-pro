// Privacy Policy text (English + Kiswahili). Shown in Settings → Privacy Policy and exported to public/privacy-policy.html
// by `node scripts/gen-privacy.mjs`. Update PRIVACY_UPDATED whenever the text changes.
import { APP_CONFIG } from './config.js';

export const PRIVACY_UPDATED = '2026-12-22';
const WA = '+' + APP_CONFIG.DEVELOPER_WHATSAPP.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4');

export const PRIVACY = {
  en: {
    title: 'Privacy Policy',
    intro: 'This policy explains how Investment Tracker Pro ("the app"), built by Germinate Tech ("we", "us"), handles information. In short: the app works offline, has no accounts, and does not send your data to us or to anyone else.',
    sections: [
      { h: 'Summary', ul: [
        'Your data stays on your device.',
        'No account, no ads, no analytics and no tracking.',
        'The app does not upload your data to any server.',
        'You can export, back up and erase your data at any time.',
      ] },
      { h: 'Information stored on your device', p: ['The app stores only what you enter or choose, and only on your phone:'], ul: [
        'Portfolio data: investments (name, symbol, category, quantity, prices, currency, dates, notes), transactions and goals.',
        'Profile and settings: display name, an optional profile photo, language, main currency and exchange rates you set.',
        'Value history: daily snapshots of your portfolio value, used to draw charts.',
        'Update reminder: the app version and the date it was installed, used to show a monthly reminder.',
        'Watchlist and calendar: assets, target prices and events you add yourself.',
        'App lock: if you turn on a PIN, only a salted, one-way hash of it is stored, never the PIN itself.',
      ], after: 'We do not collect this information. It is created by you and remains on your device.' },
      { h: 'How your data is protected', ul: [
        'Data is stored locally on your device. On Android it is encrypted with AES-256, using a key kept in the Android Keystore.',
        'Android cloud and device-transfer backups of the app data are turned off.',
        'Backups you export can be protected with a password. A backup without a password can be read by anyone who has the file, so keep it safe.',
        'The app checks whether it has been modified or is running on an unsafe (for example rooted) device. These checks run only on your device; their results are not stored or sent anywhere.',
        'No method is completely secure. Please keep your phone locked and up to date.',
      ] },
      { h: 'Information we do not collect', p: ['We do not collect or receive your name, email, phone number, location, contacts, messages, device identifiers, advertising ID, usage analytics or crash reports.'] },
      { h: 'Permissions and device features', ul: [
        'Photos: used only when you choose a profile photo with the system picker. The image is reduced in size and stored on your device.',
        'Files and sharing: when you export a backup, Android\'s share sheet lets you choose where to save or send it.',
        'Clipboard: the app only copies the payment number when you tap "Copy Payment Number".',
        'Internet: the app does not need the internet to work and does not send your data. Links you tap (WhatsApp, email) open other apps.',
        'The app does not ask for location, microphone or contacts permissions.',
      ] },
      { h: 'Links to other services', p: ['The app contains optional links to contact the developer by WhatsApp or email, and payment details (Selcom Pay) if you wish to support the developer voluntarily. When you tap a link, another app opens and its own privacy policy applies. Payments are made outside the app; we do not receive your payment information through the app. Support is optional and is never required to use the app.'] },
      { h: 'Third parties and open-source software', p: ['The app contains no third-party advertising or analytics code. It uses open-source libraries (such as Capacitor and a SQLite plugin) that run only on your device.'] },
      { h: 'Your choices and control', ul: [
        'You can view, edit and delete any investment, transaction or goal inside the app.',
        '"Erase all data" removes your holdings, transactions and goals. You can change your name or remove your photo in Profile.',
        'Uninstalling the app removes all data stored by the app on your device.',
        'Backup files you saved or shared elsewhere are outside the app; please delete them yourself if you no longer want them.',
      ] },
      { h: 'Children', p: ['The app is not directed to children under 13. We do not knowingly collect information from anyone, including children.'] },
      { h: 'Not financial advice', p: ['Investment Tracker Pro is a record-keeping and information tool. Values, charts and suggestions depend on the information you enter. The app does not provide financial, investment, tax or legal advice.'] },
      { h: 'Changes to this policy', p: ['We may update this policy when the app changes. The latest version is always in the app (Settings → Privacy Policy), with its date at the top.'] },
      { h: 'Contact us', p: ['Germinate Tech', 'Email: ' + APP_CONFIG.DEVELOPER_EMAIL, 'WhatsApp: ' + WA] },
    ],
  },
  sw: {
    title: 'Sera ya Faragha',
    intro: 'Sera hii inaeleza jinsi Investment Tracker Pro ("programu"), iliyotengenezwa na Germinate Tech ("sisi"), inavyoshughulikia taarifa. Kwa ufupi: programu inafanya kazi bila mtandao, haina akaunti, na haitumi data yako kwetu wala kwa mtu mwingine yeyote.',
    sections: [
      { h: 'Muhtasari', ul: [
        'Data yako inabaki kwenye simu yako.',
        'Hakuna akaunti, matangazo, uchambuzi wa matumizi wala ufuatiliaji.',
        'Programu haipakii data yako kwenye seva yoyote.',
        'Unaweza kuhamisha, kuhifadhi nakala na kufuta data yako wakati wowote.',
      ] },
      { h: 'Taarifa zinazohifadhiwa kwenye simu yako', p: ['Programu inahifadhi tu unachoingiza au kuchagua, na tu kwenye simu yako:'], ul: [
        'Data ya portfolio: uwekezaji (jina, alama, kundi, idadi, bei, sarafu, tarehe, maelezo), miamala na malengo.',
        'Wasifu na mipangilio: jina, picha ya wasifu (si lazima), lugha, sarafu kuu na viwango vya ubadilishaji ulivyoweka.',
        'Historia ya thamani: picha za kila siku za thamani ya portfolio yako, zinazotumika kuchora chati.',
        'Kumbusho la sasisho: toleo la programu na tarehe ilipowekwa, vinavyotumika kuonyesha kumbusho la kila mwezi.',
        'Orodha ya kufuatilia na kalenda: mali, bei lengwa na matukio unayoongeza mwenyewe.',
        'Kufuli ya programu: ukiwasha PIN, ni "hash" yake ya njia moja yenye chumvi pekee inayohifadhiwa, si PIN yenyewe.',
      ], after: 'Hatukusanyi taarifa hizi. Zinatengenezwa na wewe na zinabaki kwenye simu yako.' },
      { h: 'Jinsi data yako inavyolindwa', ul: [
        'Data inahifadhiwa ndani ya simu yako. Kwenye Android imesimbwa kwa AES-256, kwa ufunguo unaohifadhiwa kwenye Android Keystore.',
        'Nakala za wingu (cloud) na za kuhamisha kifaa za Android za data ya programu zimezimwa.',
        'Nakala unazohamisha zinaweza kulindwa kwa nenosiri. Nakala isiyo na nenosiri inaweza kusomwa na yeyote mwenye faili hiyo, kwa hiyo iweke mahali salama.',
        'Programu inakagua kama imebadilishwa au inaendeshwa kwenye kifaa kisicho salama (mfano chenye root). Ukaguzi huu unafanyika kwenye simu yako pekee; matokeo hayahifadhiwi wala kutumwa popote.',
        'Hakuna njia iliyo salama kabisa. Tafadhali weka simu yako na kufuli na uisasishe.',
      ] },
      { h: 'Taarifa ambazo hatukusanyi', p: ['Hatukusanyi wala kupokea jina lako, barua pepe, namba ya simu, eneo, anwani za mawasiliano, ujumbe, vitambulisho vya kifaa, kitambulisho cha matangazo, uchambuzi wa matumizi wala ripoti za hitilafu.'] },
      { h: 'Ruhusa na vipengele vya kifaa', ul: [
        'Picha: zinatumika tu unapochagua picha ya wasifu kwa kichaguzi cha mfumo. Picha inapunguzwa ukubwa na kuhifadhiwa kwenye simu yako.',
        'Faili na kushiriki: unapohamisha nakala, orodha ya kushiriki ya Android inakuwezesha kuchagua pa kuihifadhi au kuituma.',
        'Clipboard: programu inanakili namba ya malipo tu unapobonyeza "Nakili Namba ya Malipo".',
        'Intaneti: programu haihitaji intaneti kufanya kazi na haitumi data yako. Viungo unavyobonyeza (WhatsApp, barua pepe) vinafungua programu nyingine.',
        'Programu haiombi ruhusa za eneo, kipaza sauti wala anwani za mawasiliano.',
      ] },
      { h: 'Viungo vya huduma nyingine', p: ['Programu ina viungo vya hiari vya kuwasiliana na developer kwa WhatsApp au barua pepe, na taarifa za malipo (Selcom Pay) ukitaka kumsaidia developer kwa hiari. Ukibonyeza kiungo, programu nyingine inafunguka na sera yake ya faragha inatumika. Malipo yanafanyika nje ya programu; hatupokei taarifa zako za malipo kupitia programu. Msaada ni wa hiari na haulazimishwi kwa matumizi ya programu.'] },
      { h: 'Watu wengine na programu huria', p: ['Programu haina msimbo wa matangazo wala uchambuzi kutoka kwa watu wengine. Inatumia maktaba huria (kama Capacitor na kiendelezi cha SQLite) zinazofanya kazi kwenye simu yako pekee.'] },
      { h: 'Chaguo na udhibiti wako', ul: [
        'Unaweza kuona, kuhariri na kufuta uwekezaji, muamala au lengo lolote ndani ya programu.',
        '"Futa data yote" inaondoa uwekezaji, miamala na malengo yako. Unaweza kubadilisha jina au kuondoa picha kwenye Wasifu.',
        'Kuondoa programu (uninstall) kunafuta data yote iliyohifadhiwa na programu kwenye simu yako.',
        'Faili za nakala ulizohifadhi au kushiriki mahali pengine ziko nje ya programu; tafadhali zifute mwenyewe usipozihitaji tena.',
      ] },
      { h: 'Watoto', p: ['Programu haikulenga watoto chini ya miaka 13. Hatukusanyi taarifa kutoka kwa mtu yeyote, wakiwemo watoto.'] },
      { h: 'Si ushauri wa kifedha', p: ['Investment Tracker Pro ni zana ya kuweka kumbukumbu na taarifa. Thamani, chati na mapendekezo vinategemea taarifa unazoingiza. Programu haitoi ushauri wa kifedha, uwekezaji, kodi wala wa kisheria.'] },
      { h: 'Mabadiliko ya sera hii', p: ['Tunaweza kusasisha sera hii programu inapobadilika. Toleo la hivi karibuni liko ndani ya programu (Mipangilio → Sera ya Faragha), likiwa na tarehe juu yake.'] },
      { h: 'Wasiliana nasi', p: ['Germinate Tech', 'Barua pepe: ' + APP_CONFIG.DEVELOPER_EMAIL, 'WhatsApp: ' + WA] },
    ],
  },
};
