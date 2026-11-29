/* Countries (all ISO 3166 codes, with flags and dialling codes), a searchable country picker,
   and address fields that follow each country's format (PIN / ZIP / postcode, state lists). */
(function () {
  'use strict';
  const AM = (window.AM = window.AM || {});

  // ISO code + international dialling code
  const RAW = 'AF93 AX358 AL355 DZ213 AS1 AD376 AO244 AI1 AQ672 AG1 AR54 AM374 AW297 AU61 AT43 AZ994 BS1 BH973 BD880 BB1 BY375 BE32 BZ501 BJ229 BM1 BT975 BO591 BQ599 BA387 BW267 BR55 IO246 VG1 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 KY1 CF236 TD235 CL56 CN86 CX61 CC61 CO57 KM269 CG242 CD243 CK682 CR506 CI225 HR385 CU53 CW599 CY357 CZ420 DK45 DJ253 DM1 DO1 EC593 EG20 SV503 GQ240 ER291 EE372 SZ268 ET251 FK500 FO298 FJ679 FI358 FR33 GF594 PF689 GA241 GM220 GE995 DE49 GH233 GI350 GR30 GL299 GD1 GP590 GU1 GT502 GG44 GN224 GW245 GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IQ964 IE353 IM44 IL972 IT39 JM1 JP81 JE44 JO962 KZ7 KE254 KI686 XK383 KW965 KG996 LA856 LV371 LB961 LS266 LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 MT356 MH692 MQ596 MR222 MU230 YT262 MX52 FM691 MD373 MC377 MN976 ME382 MS1 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NC687 NZ64 NI505 NE227 NG234 NU683 NF672 KP850 MK389 MP1 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PN64 PL48 PT351 PR1 QA974 RE262 RO40 RU7 RW250 BL590 SH290 KN1 LC1 MF590 PM508 VC1 WS685 SM378 ST239 SA966 SN221 RS381 SC248 SL232 SG65 SX1 SK421 SI386 SB677 SO252 ZA27 GS500 KR82 SS211 ES34 LK94 SD249 SR597 SJ47 SE46 CH41 SY963 TW886 TJ992 TZ255 TH66 TL670 TG228 TK690 TO676 TT1 TN216 TR90 TM993 TC1 TV688 UG256 UA380 AE971 GB44 US1 UM1 UY598 VI1 UZ998 VU678 VA39 VE58 VN84 WF681 EH212 YE967 ZM260 ZW263';
  let names = null;
  try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch {}
  const FIX = { XK: 'Kosovo', MM: 'Myanmar (Burma)', CI: 'Côte d’Ivoire', CD: 'Congo (DRC)', CG: 'Congo (Republic)', KP: 'North Korea', KR: 'South Korea', PS: 'Palestine', TW: 'Taiwan', MK: 'North Macedonia' };
  const flag = (cc) => cc.replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
  const COUNTRIES = RAW.split(' ').map((t) => {
    const code = t.slice(0, 2), dial = t.slice(2);
    let name = FIX[code]; if (!name) { try { name = names ? names.of(code) : code; } catch { name = code; } }
    return { code, name, dial: '+' + dial, flag: flag(code) };
  }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const POPULAR = ['IN', 'AE', 'US', 'GB', 'CA', 'AU', 'SG', 'SA', 'QA', 'NP'];
  const byCode = (c) => COUNTRIES.find((x) => x.code === c);
  const byName = (n) => { const s = String(n || '').trim().toLowerCase(); return COUNTRIES.find((x) => x.name.toLowerCase() === s || x.code.toLowerCase() === s) || (s === 'usa' || s === 'united states of america' ? byCode('US') : s === 'uk' || s === 'england' ? byCode('GB') : s === 'uae' || s === 'dubai' ? byCode('AE') : null); };

  // address formats: postal label + pattern, state label + list (if any), which parts are required
  const IN_STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
  const US_STATES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'];
  const CA_PROV = ['Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador', 'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ontario', 'Prince Edward Island', 'Quebec', 'Saskatchewan', 'Yukon'];
  const AU_STATES = ['Australian Capital Territory', 'New South Wales', 'Northern Territory', 'Queensland', 'South Australia', 'Tasmania', 'Victoria', 'Western Australia'];
  const AE_EMIRATES = ['Abu Dhabi', 'Ajman', 'Dubai', 'Fujairah', 'Ras Al Khaimah', 'Sharjah', 'Umm Al Quwain'];
  const NP_PROV = ['Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim'];
  const F = (postal, re, ex, state, list, stateReq, postalReq = true) => ({ postal, re, ex, state, list, stateReq, postalReq });
  const FORMATS = {
    IN: F('PIN code', /^[1-9]\d{5}$/, '110001', 'State / UT', IN_STATES, true),
    US: F('ZIP code', /^\d{5}(-\d{4})?$/, '10001', 'State', US_STATES, true),
    CA: F('Postal code', /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/, 'M5V 2T6', 'Province / territory', CA_PROV, true),
    GB: F('Postcode', /^[A-Za-z]{1,2}\d[A-Za-z\d]? ?\d[A-Za-z]{2}$/, 'SW1A 1AA', 'County', null, false),
    AU: F('Postcode', /^\d{4}$/, '2000', 'State / territory', AU_STATES, true),
    AE: F('P.O. Box', /^\d{1,7}$/, '12345', 'Emirate', AE_EMIRATES, true, false),
    NP: F('Postal code', /^\d{5}$/, '44600', 'Province', NP_PROV, false),
    SG: F('Postal code', /^\d{6}$/, '018956', '', null, false),
    SA: F('Postal code', /^\d{5}(-\d{4})?$/, '12345', 'Region', null, false),
    QA: F('Zone / P.O. Box', /^[\w -]{1,10}$/, '', 'Municipality', null, false, false),
    BH: F('Block / P.O. Box', /^[\w -]{1,10}$/, '', 'Governorate', null, false, false),
    KW: F('Postal code', /^\d{5}$/, '13001', 'Governorate', null, false, false),
    OM: F('Postal code', /^\d{3}$/, '112', 'Governorate', null, false, false),
    BD: F('Postal code', /^\d{4}$/, '1205', 'Division', null, false),
    LK: F('Postal code', /^\d{5}$/, '00100', 'Province', null, false),
    PK: F('Postal code', /^\d{5}$/, '54000', 'Province', null, false),
    NZ: F('Postcode', /^\d{4}$/, '1010', 'Region', null, false),
    ZA: F('Postal code', /^\d{4}$/, '2000', 'Province', null, false),
    DE: F('Postleitzahl (PLZ)', /^\d{5}$/, '10115', 'State', null, false),
    FR: F('Code postal', /^\d{5}$/, '75001', 'Region', null, false),
    IT: F('CAP', /^\d{5}$/, '00184', 'Province', null, false),
    ES: F('Código postal', /^\d{5}$/, '28001', 'Province', null, false),
    NL: F('Postcode', /^\d{4} ?[A-Za-z]{2}$/, '1012 AB', 'Province', null, false),
    JP: F('Postal code', /^\d{3}-?\d{4}$/, '100-0001', 'Prefecture', null, true),
    CN: F('Postal code', /^\d{6}$/, '100000', 'Province', null, true),
    MY: F('Postcode', /^\d{5}$/, '50450', 'State', null, true),
    BR: F('CEP', /^\d{5}-?\d{3}$/, '01001-000', 'State', null, true),
    MX: F('Código postal', /^\d{5}$/, '06000', 'State', null, true),
    RU: F('Postal code', /^\d{6}$/, '101000', 'Region', null, false),
    HK: F('', null, '', 'District', null, false, false),
    IE: F('Eircode', /^[A-Za-z]\d[\dWw] ?[A-Za-z\d]{4}$/, 'D02 X285', 'County', null, false, false),
  };
  const DEFAULT = F('Postal / ZIP code', /^[A-Za-z0-9 -]{2,12}$/, '', 'State / province / region', null, false, false);
  const formatOf = (code) => FORMATS[code] || DEFAULT;
  function guessCountry() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (/Kolkata|Calcutta/.test(tz)) return 'IN';
      const m = { 'Asia/Dubai': 'AE', 'Europe/London': 'GB', 'Asia/Singapore': 'SG', 'Asia/Kathmandu': 'NP', 'Asia/Dhaka': 'BD', 'Asia/Colombo': 'LK', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'America/Toronto': 'CA', 'America/Vancouver': 'CA' }[tz];
      if (m) return m; if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix)/.test(tz)) return 'US';
      const lang = (navigator.language || '').split('-')[1]; if (lang && byCode(lang.toUpperCase())) return lang.toUpperCase();
    } catch {}
    return 'IN';
  }

  /* ---------- searchable country picker (combobox) ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let cpSeq = 0;
  function countryPicker(host, { value, onChange, showDial = false, compact = false, label = 'Country' } = {}) {
    const id = 'cp' + ++cpSeq; let cur = byCode(value) || byName(value) || byCode(guessCountry());
    host.classList.add('cp'); if (compact) host.classList.add('cp-compact');
    host.innerHTML = `<button type="button" class="field cp-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(label)}"></button>
      <div class="cp-pop" hidden><input class="field cp-q" placeholder="Search country${showDial ? ' or code' : ''}…" autocomplete="off" aria-label="Search countries"><ul class="cp-list" role="listbox" id="${id}"></ul></div>`;
    const btn = host.querySelector('.cp-btn'), pop = host.querySelector('.cp-pop'), q = host.querySelector('.cp-q'), list = host.querySelector('.cp-list');
    const paint = () => { btn.innerHTML = `<span class="cp-flag">${cur.flag}</span><span class="cp-name">${compact ? esc(cur.dial) : esc(cur.name)}</span>${showDial && !compact ? `<span class="cp-dial">${esc(cur.dial)}</span>` : ''}<svg class="ic cp-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>`; };
    let items = [], active = 0;
    const draw = () => {
      const s = q.value.trim().toLowerCase().replace(/^\+/, '');
      const match = (c) => !s || c.name.toLowerCase().includes(s) || c.code.toLowerCase() === s || c.dial.slice(1).startsWith(s);
      const pop1 = s ? [] : POPULAR.map(byCode); const score = (c) => { const n = c.name.toLowerCase(); return n === s || c.code.toLowerCase() === s ? 0 : n.startsWith(s) ? 1 : n.split(/[\s(]+/).some((w) => w.startsWith(s)) ? 2 : 3; }; const rest = COUNTRIES.filter(match).sort((a, b) => (s ? score(a) - score(b) : 0) || a.name.localeCompare(b.name, 'en'));
      items = [...pop1, ...rest.filter((c) => !pop1.includes(c))];
      list.innerHTML = (pop1.length ? '<li class="cp-sep">Popular</li>' : '') + items.map((c, i) => `${pop1.length && i === pop1.length ? '<li class="cp-sep">All countries</li>' : ''}<li role="option" data-i="${i}" class="cp-opt${c === cur ? ' sel' : ''}" aria-selected="${c === cur}"><span class="cp-flag">${c.flag}</span><span class="cp-n">${esc(c.name)}</span><span class="cp-d">${esc(c.dial)}</span></li>`).join('') + (items.length ? '' : '<li class="cp-empty">No country found</li>');
      active = Math.max(0, items.indexOf(cur)); hi();
    };
    const hi = () => { list.querySelectorAll('.cp-opt').forEach((li) => li.classList.toggle('act', +li.dataset.i === active)); const a = list.querySelector('.cp-opt.act'); if (a) a.scrollIntoView({ block: 'nearest' }); };
    const open = () => { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); q.value = ''; draw(); setTimeout(() => q.focus(), 0); };
    const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    const pick = (c) => { if (!c) return; cur = c; paint(); close(); btn.focus(); onChange && onChange(c); host.dispatchEvent(new Event('change', { bubbles: true })); };
    btn.addEventListener('click', () => (pop.hidden ? open() : close()));
    q.addEventListener('input', draw);
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); hi(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); hi(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(items[active]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); btn.focus(); }
    });
    list.addEventListener('click', (e) => { const li = e.target.closest('.cp-opt'); if (li) pick(items[+li.dataset.i]); });
    document.addEventListener('pointerdown', (e) => { if (!host.contains(e.target)) close(); });
    paint();
    return { get value() { return cur; }, set(code) { const c = byCode(code) || byName(code); if (c) { cur = c; paint(); } } };
  }

  /* ---------- address block that follows the chosen country ---------- */
  function addressFields(host, data = {}, { required = true, prefix = 'a' } = {}) {
    host.innerHTML = `<div class="grid gap-4 sm:grid-cols-2">
      <div class="sm:col-span-2"><label class="label">Country *</label><div data-cp></div><input type="hidden" name="country"><input type="hidden" name="countryCode"></div>
      <div class="sm:col-span-2"><label class="label" for="${prefix}-a1">Address line 1${required ? ' *' : ''}</label><input id="${prefix}-a1" name="address1" class="field" maxlength="150" autocomplete="address-line1" placeholder="House / flat no., building, street"></div>
      <div class="sm:col-span-2"><label class="label" for="${prefix}-a2">Address line 2</label><input id="${prefix}-a2" name="address2" class="field" maxlength="150" autocomplete="address-line2" placeholder="Area, landmark (optional)"></div>
      <div><label class="label" for="${prefix}-city">City / town *</label><input id="${prefix}-city" name="city" class="field" maxlength="80" autocomplete="address-level2"></div>
      <div data-state></div>
      <div data-postal></div>
    </div>`;
    const q = (s) => host.querySelector(s);
    q('[name=address1]').value = data.address1 || ''; q('[name=address2]').value = data.address2 || ''; q('[name=city]').value = data.city || '';
    const st = q('[data-state]'), po = q('[data-postal]');
    let fmt = DEFAULT, stateVal = data.state || '', postalVal = data.postal || '';
    const paint = (c) => {
      const prevState = st.querySelector('[name=state]'); if (prevState) stateVal = prevState.value; const prevPo = po.querySelector('[name=postal]'); if (prevPo) postalVal = prevPo.value;
      fmt = formatOf(c.code);
      q('[name=country]').value = c.name; q('[name=countryCode]').value = c.code;
      if (fmt.state) {
        const req = fmt.stateReq && required ? ' *' : '';
        st.innerHTML = fmt.list
          ? `<label class="label" for="${prefix}-st">${esc(fmt.state)}${req}</label><select id="${prefix}-st" name="state" class="field" autocomplete="address-level1"><option value="">Choose ${esc(fmt.state.toLowerCase())}</option>${fmt.list.map((s) => `<option ${s === stateVal ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`
          : `<label class="label" for="${prefix}-st">${esc(fmt.state)}${req || ' <span class="text-stone-500">(optional)</span>'}</label><input id="${prefix}-st" name="state" class="field" maxlength="80" autocomplete="address-level1" value="${esc(stateVal)}">`;
        st.hidden = false;
      } else { st.innerHTML = '<input type="hidden" name="state" value="">'; st.hidden = true; }
      if (fmt.postal) {
        po.innerHTML = `<label class="label" for="${prefix}-po">${esc(fmt.postal)}${fmt.postalReq && required ? ' *' : ' <span class="text-stone-500">(optional)</span>'}</label><input id="${prefix}-po" name="postal" class="field" maxlength="12" autocomplete="postal-code" ${c.code === 'IN' ? 'inputmode="numeric" pattern="[0-9]*"' : ''} placeholder="${esc(fmt.ex ? 'e.g. ' + fmt.ex : '')}" value="${esc(postalVal)}">`;
        po.hidden = false;
      } else { po.innerHTML = '<input type="hidden" name="postal" value="">'; po.hidden = true; }
    };
    const picker = countryPicker(q('[data-cp]'), { value: data.countryCode || data.country, onChange: paint });
    paint(picker.value);
    return {
      picker,
      validate() {
        const v = (n) => (host.querySelector(`[name=${n}]`) || {}).value || '';
        const c = picker.value;
        if (required && v('address1').trim().length < 3) return 'Please enter your address (house / street)';
        if (!v('city').trim()) return 'Please enter your city';
        if (fmt.state && fmt.stateReq && required && !v('state').trim()) return `Please choose your ${fmt.state.toLowerCase()}`;
        const pc = v('postal').trim();
        if (fmt.postal && fmt.postalReq && required && !pc) return `Please enter your ${fmt.postal}`;
        if (pc && fmt.re && !fmt.re.test(pc)) return `That ${fmt.postal} doesn't look right for ${c.name}${fmt.ex ? ` (e.g. ${fmt.ex})` : ''}`;
        return '';
      },
    };
  }

  /* ---------- phone input with country code ---------- */
  function phoneField(host, { value = '', name = 'phone', id = '' } = {}) {
    host.innerHTML = `<div class="flex gap-2"><div data-dial class="w-[118px] shrink-0"></div><input ${id ? `id="${id}"` : ''} type="tel" class="field min-w-0 flex-1" maxlength="20" autocomplete="tel-national" inputmode="tel" placeholder="98765 43210"><input type="hidden" name="${name}"></div>`;
    const num = host.querySelector('input[type=tel]'), hidden = host.querySelector(`input[name=${name}]`);
    let dialC = null; const m = String(value).match(/^\+(\d{1,4})\s*(.*)$/);
    if (m) { const c = COUNTRIES.filter((x) => x.dial === '+' + m[1]); dialC = c.find((x) => x.code === guessCountry()) || c.find((x) => ['IN', 'US', 'GB', 'AE'].includes(x.code)) || c[0]; num.value = m[2]; } else num.value = value;
    const sync = () => { const d = num.value.replace(/[^\d ]/g, '').trim(); hidden.value = d ? `${pick.value.dial} ${d}` : ''; };
    const pick = countryPicker(host.querySelector('[data-dial]'), { value: dialC ? dialC.code : guessCountry(), compact: true, showDial: true, label: 'Country code', onChange: sync });
    num.addEventListener('input', sync); sync();
    return { picker: pick, sync, get digits() { return num.value.replace(/\D/g, ''); }, input: num };
  }

  AM.geo = { COUNTRIES, byCode, byName, formatOf, guessCountry, countryPicker, addressFields, phoneField };
})();
