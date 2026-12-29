/**
 * The apps people keep and move money with, by country: only where the euro is, because the wallet adds up in euros.
 * `kind`: what it is in the wallet (see ACCOUNT_KINDS). `linked`: it has no money of its own. It moves what is in a bank account or a
 * card of yours, so it never counts in the total (see transferNotes.js for the one that logs itself).
 */
export const COUNTRIES = [
  {
    key: 'pt',
    flag: '🇵🇹',
    label: 'Portugal',
    zones: ['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores'],
    apps: [
      { key: 'mbway', name: 'MB WAY', linked: true, color: '#FF5A5F', sub: 'What you send and receive' },
      { key: 'activobank', name: 'ActivoBank', kind: 'bank', color: '#3BC9DB' },
      { key: 'ctt', name: 'Banco CTT', kind: 'bank', color: '#FF6B6B' },
      { key: 'bpi', name: 'BPI', kind: 'bank', color: '#FF922B' },
      { key: 'cgd', name: 'Caixa Geral de Depósitos', kind: 'bank', color: '#4DABF7' },
      { key: 'creditoagricola', name: 'Crédito Agrícola', kind: 'bank', color: '#51CF66' },
      { key: 'millennium', name: 'Millennium bcp', kind: 'bank', color: '#E64980' },
      { key: 'moey', name: 'moey!', kind: 'card', color: '#20C997' },
      { key: 'montepio', name: 'Montepio', kind: 'bank', color: '#FCC419' },
      { key: 'novobanco', name: 'novobanco', kind: 'bank', color: '#94D82D' },
      { key: 'santander', name: 'Santander', kind: 'bank', color: '#FF4D4D' },
    ],
  },
  {
    key: 'es',
    flag: '🇪🇸',
    label: 'Spain',
    zones: ['Europe/Madrid', 'Atlantic/Canary', 'Africa/Ceuta'],
    apps: [
      { key: 'bizum', name: 'Bizum', linked: true, color: '#22B8CF', sub: 'What you send and receive' },
      { key: 'bbva', name: 'BBVA', kind: 'bank', color: '#4DABF7' },
      { key: 'caixabank', name: 'CaixaBank', kind: 'bank', color: '#3BC9DB' },
      { key: 'imagin', name: 'imagin', kind: 'card', color: '#20C997' },
      { key: 'sabadell', name: 'Banco Sabadell', kind: 'bank', color: '#748FFC' },
      { key: 'santander', name: 'Santander', kind: 'bank', color: '#FF4D4D' },
    ],
  },
  {
    key: 'fr',
    flag: '🇫🇷',
    label: 'France',
    zones: ['Europe/Paris'],
    apps: [
      { key: 'wero', name: 'Wero', linked: true, color: '#FCC419', sub: 'What you send and receive' },
      { key: 'bnp', name: 'BNP Paribas', kind: 'bank', color: '#20C997' },
      { key: 'boursobank', name: 'BoursoBank', kind: 'bank', color: '#E64980' },
      { key: 'creditagricole', name: 'Crédit Agricole', kind: 'bank', color: '#51CF66' },
      { key: 'societegenerale', name: 'Société Générale', kind: 'bank', color: '#FF4D4D' },
    ],
  },
  {
    key: 'de',
    flag: '🇩🇪',
    label: 'Germany',
    zones: ['Europe/Berlin', 'Europe/Busingen'],
    apps: [
      { key: 'wero', name: 'Wero', linked: true, color: '#FCC419', sub: 'What you send and receive' },
      { key: 'commerzbank', name: 'Commerzbank', kind: 'bank', color: '#FFD43B' },
      { key: 'dkb', name: 'DKB', kind: 'bank', color: '#4DABF7' },
      { key: 'ing', name: 'ING', kind: 'bank', color: '#FF922B' },
      { key: 'sparkasse', name: 'Sparkasse', kind: 'bank', color: '#FF4D4D' },
    ],
  },
  {
    key: 'it',
    flag: '🇮🇹',
    label: 'Italy',
    zones: ['Europe/Rome'],
    apps: [
      { key: 'bancomat', name: 'BANCOMAT Pay', linked: true, color: '#4DABF7', sub: 'What you send and receive' },
      { key: 'intesa', name: 'Intesa Sanpaolo', kind: 'bank', color: '#51CF66' },
      { key: 'postepay', name: 'Postepay', kind: 'card', color: '#FCC419' },
      { key: 'satispay', name: 'Satispay', kind: 'card', color: '#FF6B6B' },
      { key: 'unicredit', name: 'UniCredit', kind: 'bank', color: '#FF4D4D' },
    ],
  },
];

/** The ones that are the same wherever you live. */
export const EVERYWHERE = [
  { key: 'revolut', name: 'Revolut', kind: 'card', color: '#EA8CFF' },
  { key: 'n26', name: 'N26', kind: 'card', color: '#38D9A9' },
  { key: 'paypal', name: 'PayPal', kind: 'card', color: '#4DABF7' },
  { key: 'traderepublic', name: 'Trade Republic', kind: 'broker', color: '#CED4DA' },
  { key: 'wise', name: 'Wise', kind: 'card', color: '#A9E34B' },
];

const ALL = [...COUNTRIES.flatMap((c) => c.apps), ...EVERYWHERE];
export const appInfo = (key) => (key ? ALL.find((a) => a.key === key) : null) || null;

/** Where the phone is, by its clock: no permission and nothing sent anywhere. The first country when it is none of them. */
export function homeCountry(zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  return (COUNTRIES.find((c) => c.zones.includes(zone)) || COUNTRIES[0]).key;
}
