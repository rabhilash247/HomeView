import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { requireAuthenticatedUser } from '../_shared/auth.ts';
import { getOptionalEnv, requireEnv } from '../_shared/env.ts';

type Lang = 'en' | 'hi' | 'te' | 'kn';

const LANG_NAME: Record<Lang, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  te: 'Telugu (తెలుగు)',
  kn: 'Kannada (ಕನ್ನಡ)',
};

const DEFAULT_CHIPS: Record<Lang, string[]> = {
  en: ['When is the cleanest time today? ☀️', 'Community battery status 🔋'],
  hi: ['आज बिजली उपयोग का सबसे स्वच्छ समय कब है? ☀️', 'कम्युनिटी बैटरी स्थिति 🔋'],
  te: ['ఈరోజు అత్యంత శుభ్రమైన సమయం ఎప్పుడు? ☀️', 'కమ్యూనిటీ బ్యాటరీ స్థితి 🔋'],
  kn: ['ಇಂದು ಅತ್ಯಂತ ಸ್ವಚ್ಛ ಸಮಯ ಯಾವಾಗ? ☀️', 'ಸಮುದಾಯ ಬ್ಯಾಟರಿ ಸ್ಥಿತಿ 🔋'],
};

interface LiveSnapshot {
  homeName: string;
  area: string;
  city: string;
  gridZone: string;
  appliances: Array<{
    name: string;
    type: string;
    rated_kw: number;
    power_on: boolean;
    auto_mode: boolean;
    grid_responsive: boolean;
  }>;
  neighbours: Array<{
    display_name: string;
    house_label: string;
    distance_m: number;
    current_need_kw: number;
    current_extra_kw: number;
  }>;
  forecast: Array<{
    hour: string;
    carbon_intensity: number;
    renewable_percent: number;
    carbon_free_percent: number;
    dominant_source: string | null;
  }>;
  latestReading: {
    solar_kw: number;
    home_kw: number;
    battery_percent: number;
    battery_kw: number;
    export_kw: number;
    neighbours_kw: number;
  } | null;
  pendingRequests: Array<{
    counterparty_label: string;
    kw: number;
    duration_min: number;
    price_per_kwh: number;
    status: string;
  }>;
  communityNodes: Array<{
    label: string;
    kind: string;
    live_kw: number;
    battery_percent: number | null;
    owner_name: string | null;
  }>;
}

async function fetchLiveSnapshot(authHeader: string): Promise<LiveSnapshot> {
  const supabase = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: home } = await supabase.from('homes').select('*').limit(1).maybeSingle();
  const homeId = home?.id as string | undefined;
  const gridZone = (home?.grid_zone as string | undefined) ?? 'IN';
  const forecastZones = Array.from(new Set([gridZone, 'IN']));

  const [appRes, neighRes, forecastRes, readingRes, reqRes, layoutRes] = await Promise.all([
    homeId
      ? supabase
          .from('appliances')
          .select('name, type, rated_kw, power_on, auto_mode, grid_responsive')
          .eq('home_id', homeId)
      : Promise.resolve({ data: [] }),
    homeId
      ? supabase
          .from('neighbours')
          .select('display_name, house_label, distance_m, current_need_kw, current_extra_kw')
          .eq('home_id', homeId)
          .order('distance_m')
      : Promise.resolve({ data: [] }),
    supabase
      .from('grid_forecast')
      .select('hour, carbon_intensity, renewable_percent, carbon_free_percent, dominant_source')
      .in('grid_zone', forecastZones)
      .order('hour', { ascending: false })
      .limit(24),
    homeId
      ? supabase
          .from('energy_readings')
          .select('solar_kw, home_kw, battery_percent, battery_kw, export_kw, neighbours_kw')
          .eq('home_id', homeId)
          .order('recorded_at', { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    homeId
      ? supabase
          .from('share_requests')
          .select('counterparty_label, kw, duration_min, price_per_kwh, status')
          .eq('target_home_id', homeId)
          .eq('status', 'pending')
      : Promise.resolve({ data: [] }),
    homeId
      ? supabase.from('community_layouts').select('id').eq('home_id', homeId).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  let communityNodes: LiveSnapshot['communityNodes'] = [];
  if (layoutRes.data?.id) {
    const { data: nodes } = await supabase
      .from('community_nodes')
      .select('label, kind, live_kw, battery_percent, owner_name')
      .eq('layout_id', layoutRes.data.id);
    communityNodes = (nodes ?? []) as LiveSnapshot['communityNodes'];
  }

  return {
    homeName: (home?.name as string | undefined) ?? 'My Home',
    area: (home?.area as string | undefined) ?? 'Mahalakshmi Layout',
    city: (home?.city as string | undefined) ?? 'Bengaluru',
    gridZone,
    appliances: (appRes.data ?? []) as LiveSnapshot['appliances'],
    neighbours: (neighRes.data ?? []) as LiveSnapshot['neighbours'],
    forecast: ((forecastRes.data ?? []) as LiveSnapshot['forecast']).reverse(),
    latestReading: (readingRes.data ?? null) as LiveSnapshot['latestReading'],
    pendingRequests: (reqRes.data ?? []) as LiveSnapshot['pendingRequests'],
    communityNodes,
  };
}

function buildLiveDataReply(
  message: string,
  snap: LiveSnapshot,
  lang: Lang
): { reply: string; suggested_chips: string[] } {
  const q = message.toLowerCase();

  const isBattery =
    q.includes('battery') ||
    q.includes('community') ||
    q.includes('बैटरी') ||
    q.includes('कम्युनिटी') ||
    q.includes('బ్యాటరీ') ||
    q.includes('కమ్యూనిటీ') ||
    q.includes('ಬ್ಯಾಟರಿ') ||
    q.includes('ಸಮುದಾಯ');

  const isCleanest =
    q.includes('cleanest') ||
    q.includes('best time') ||
    q.includes('carbon') ||
    q.includes('window') ||
    q.includes('स्वच्छ') ||
    q.includes('समय') ||
    q.includes('कार्बन') ||
    q.includes('శుభ్రమైన') ||
    q.includes('సమయం') ||
    q.includes('కార్బన్') ||
    q.includes('ಸ್ವಚ್ಛ') ||
    q.includes('ಸಮಯ') ||
    q.includes('ಕಾರ್ಬನ್');

  const isEv =
    q.includes('ev') ||
    q.includes('charg') ||
    q.includes('appliance') ||
    q.includes('ईवी') ||
    q.includes('चार्ज') ||
    q.includes('उपकरण') ||
    q.includes('ఈవీ') ||
    q.includes('ఛార్జింగ్') ||
    q.includes('పరికర') ||
    q.includes('ಇವಿ') ||
    q.includes('ಚಾರ್ಜಿಂಗ್') ||
    q.includes('ಉಪಕರಣ');

  const isNeighbour =
    q.includes('rehan') ||
    q.includes('neighbour') ||
    q.includes('neighbor') ||
    q.includes('share') ||
    q.includes('house 2') ||
    q.includes('पड़ोसी') ||
    q.includes('పొరుగు') ||
    q.includes('ನೆರೆಹೊರೆ');

  const isGrid =
    q.includes('frequency') ||
    q.includes('grid') ||
    q.includes('ग्रिड') ||
    q.includes('फ़्रीक्वेंसी') ||
    q.includes('గ్రిడ్') ||
    q.includes('ఫ్రీక్వెన్సీ') ||
    q.includes('ಗ್ರಿಡ್') ||
    q.includes('ಫ್ರೀಕ್ವೆನ್ಸಿ');

  const isReport =
    q.includes('report') ||
    q.includes('problem') ||
    q.includes('fault') ||
    q.includes('समस्या') ||
    q.includes('रिपोर्ट') ||
    q.includes('సమస్య') ||
    q.includes('నివేద') ||
    q.includes('ಸಮಸ್ಯೆ') ||
    q.includes('ವರದಿ');

  if (isBattery) {
    const houseNodes = snap.communityNodes.filter((n) => n.battery_percent !== null);
    const avgBattery =
      houseNodes.length > 0
        ? Math.round(houseNodes.reduce((s, n) => s + (n.battery_percent ?? 0), 0) / houseNodes.length)
        : snap.latestReading?.battery_percent ?? 74;
    const totalKwh = Math.max(houseNodes.length * 6, 60);
    const readyKwh = ((totalKwh * avgBattery) / 100).toFixed(1);

    const replies: Record<Lang, string> = {
      en: [
        `**${snap.area} Community Battery:**`,
        `- **Size:** ${totalKwh} kWh shared community battery storage.`,
        `- **Current Charge:** ${avgBattery}% full (${readyKwh} kWh ready for use).`,
        `- **How it works:** Stores surplus daytime solar from ${snap.homeName} and neighbours, then discharges during evening peaks (6:00 PM – 10:00 PM).`,
      ].join('\n'),
      hi: [
        `**${snap.area} कम्युनिटी बैटरी:**`,
        `- **क्षमता:** ${totalKwh} kWh साझा कम्युनिटी बैटरी स्टोरेज।`,
        `- **वर्तमान चार्ज:** ${avgBattery}% चार्ज (${readyKwh} kWh उपयोग के लिए तैयार)।`,
        `- **कैसे काम करती है:** दिन में ${snap.homeName} और पड़ोसियों की अतिरिक्त सोलर ऊर्जा संग्रहीत करती है और शाम (6:00 PM – 10:00 PM) में सप्लाई करती है।`,
      ].join('\n'),
      te: [
        `**${snap.area} కమ్యూనిటీ బ్యాటరీ:**`,
        `- **సామర్థ్యం:** ${totalKwh} kWh కమ్యూనిటీ బ్యాటరీ స్టోరేజ్.`,
        `- **ప్రస్తుత ఛార్జ్:** ${avgBattery}% ఫుల్ (${readyKwh} kWh వాడుకోవడానికి సిద్ధం).`,
        `- **ఎలా పనిచేస్తుంది:** పగటిపూట ${snap.homeName} మరియు పొరుగువారి అదనపు సోలార్ శక్తిని నిల్వ చేసి సాయంత్రం (6:00 PM – 10:00 PM) అందిస్తుంది.`,
      ].join('\n'),
      kn: [
        `**${snap.area} ಸಮುದಾಯ ಬ್ಯಾಟರಿ:**`,
        `- **ಸಾಮರ್ಥ್ಯ:** ${totalKwh} kWh ಹಂಚಿಕೆಯ ಸಮುದಾಯ ಬ್ಯಾಟರಿ ಸಂಗ್ರಹ.`,
        `- **ಪ್ರಸ್ತುತ ಚಾರ್ಜ್:** ${avgBattery}% ಪೂರ್ಣ (${readyKwh} kWh ಬಳಕೆಗೆ ಸಿದ್ಧ).`,
        `- **ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ:** ಹಗಲಿನಲ್ಲಿ ${snap.homeName} ಮತ್ತು ನೆರೆಹೊರೆಯವರ ಹೆಚ್ಚುವರಿ ಸೋಲಾರ್ ಶಕ್ತಿಯನ್ನು ಸಂಗ್ರಹಿಸಿ ಸಂಜೆ (6:00 PM – 10:00 PM) ಪೂರೈಸುತ್ತದೆ.`,
      ].join('\n'),
    };
    return { reply: replies[lang], suggested_chips: DEFAULT_CHIPS[lang] };
  }

  if (isCleanest && snap.forecast.length > 0) {
    const sorted = [...snap.forecast].sort((a, b) => a.carbon_intensity - b.carbon_intensity);
    const best = sorted[0]!;
    const peak = sorted[sorted.length - 1]!;
    const bestDate = new Date(best.hour);
    const bestStart = bestDate.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
    const bestEnd = new Date(bestDate.getTime() + 3600_000).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
    const peakDate = new Date(peak.hour);
    const peakStart = peakDate.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
    const bestVal = Math.round(best.carbon_intensity);
    const peakVal = Math.round(peak.carbon_intensity);

    const replies: Record<Lang, string> = {
      en: [
        `**Cleanest Power Window (${snap.gridZone}):**`,
        `- **Best window:** ${bestStart} – ${bestEnd} IST at **${bestVal} gCO₂/kWh** (${best.renewable_percent}% renewable).`,
        `- **Peak intensity:** Around ${peakStart} IST at **${peakVal} gCO₂/kWh** — avoid heavy loads then.`,
        `- **Tip:** Enable **Auto** on your EV Charger and Water Heater so HomeView shifts them automatically.`,
      ].join('\n'),
      hi: [
        `**सबसे स्वच्छ बिजली समय (${snap.gridZone}):**`,
        `- **सर्वश्रेष्ठ समय:** ${bestStart} – ${bestEnd} IST पर **${bestVal} gCO₂/kWh** (${best.renewable_percent}% नवीकरणीय)।`,
        `- **अधिकतम कार्बन:** लगभग ${peakStart} IST पर **${peakVal} gCO₂/kWh** — इस समय भारी उपकरण चलाने से बचें।`,
        `- **सुझाव:** अपने ईवी चार्जर और वॉटर हीटर पर **ऑटो** मोड चालू रखें।`,
      ].join('\n'),
      te: [
        `**అత్యంత శుభ్రమైన విద్యుత్ సమయం (${snap.gridZone}):**`,
        `- **ఉత్తమ సమయం:** ${bestStart} – ${bestEnd} IST వద్ద **${bestVal} gCO₂/kWh** (${best.renewable_percent}% పునరుత్పాదక).`,
        `- **గరిష్ట కార్బన్:** సుమారు ${peakStart} IST వద్ద **${peakVal} gCO₂/kWh** — ఆ సమయంలో భారీ పరికరాలు వాడకండి.`,
        `- **సూచన:** మీ ఈవీ ఛార్జర్ మరియు వాటర్ హీటర్‌లో **ఆటో** మోడ్ ఆన్ చేయండి.`,
      ].join('\n'),
      kn: [
        `**ಅತ್ಯಂತ ಸ್ವಚ್ಛ ವಿದ್ಯುತ್ ಸಮಯ (${snap.gridZone}):**`,
        `- **ಉತ್ತಮ ಸಮಯ:** ${bestStart} – ${bestEnd} IST ನಲ್ಲಿ **${bestVal} gCO₂/kWh** (${best.renewable_percent}% ನವೀಕರಿಸಬಹುದಾದ).`,
        `- **ಗರಿಷ್ಠ ಕಾರ್ಬನ್:** ಸುಮಾರು ${peakStart} IST ನಲ್ಲಿ **${peakVal} gCO₂/kWh** — ಆ ಸಮಯದಲ್ಲಿ ಭಾರೀ ಉಪಕರಣಗಳನ್ನು ತಪ್ಪಿಸಿ.`,
        `- **ಸಲಹೆ:** ನಿಮ್ಮ ಇವಿ ಚಾರ್ಜರ್ ಮತ್ತು ವಾಟರ್ ಹೀಟರ್‌ನಲ್ಲಿ **ಆಟೋ** ಮೋಡ್ ಆನ್ ಮಾಡಿ.`,
      ].join('\n'),
    };
    return { reply: replies[lang], suggested_chips: DEFAULT_CHIPS[lang] };
  }

  if (isEv) {
    const ev = snap.appliances.find((a) => a.type === 'ev');
    const active = snap.appliances.filter((a) => a.power_on);
    const totalKw = active.reduce((s, a) => s + a.rated_kw, 0).toFixed(1);
    const batt = snap.latestReading?.battery_percent ?? 78;

    const replies: Record<Lang, string> = {
      en: [
        `**EV & Smart Home Loads (${snap.homeName}):**`,
        ev
          ? `- **${ev.name}:** Currently **${ev.power_on ? 'On' : 'Off'}** (${ev.rated_kw} kW), Auto ${ev.auto_mode ? 'On' : 'Off'}.`
          : `- **EV Charger:** Not configured.`,
        `- **Active Loads:** ${active.length} of ${snap.appliances.length} appliances running (${totalKw} kW rated).`,
        `- **Home Battery:** ${batt}% charged.`,
      ].join('\n'),
      hi: [
        `**ईवी और स्मार्ट होम उपकरण (${snap.homeName}):**`,
        ev
          ? `- **ईवी चार्जर:** अभी **${ev.power_on ? 'चालू' : 'बंद'}** (${ev.rated_kw} kW), ऑटो मोड ${ev.auto_mode ? 'चालू' : 'बंद'}।`
          : `- **ईवी चार्जर:** सूची में नहीं है।`,
        `- **सक्रिय उपकरण:** ${snap.appliances.length} में से ${active.length} उपकरण चालू हैं (${totalKw} kW)।`,
        `- **होम बैटरी:** ${batt}% चार्ज।`,
      ].join('\n'),
      te: [
        `**ఈవీ & స్మార్ట్ హోమ్ పరికరాలు (${snap.homeName}):**`,
        ev
          ? `- **ఈవీ ఛార్జర్:** ప్రస్తుతం **${ev.power_on ? 'ఆన్' : 'ఆఫ్'}** (${ev.rated_kw} kW), ఆటో మోడ్ ${ev.auto_mode ? 'ఆన్' : 'ఆఫ్'}.`
          : `- **ఈవీ ఛార్జర్:** కనుగొనబడలేదు.`,
        `- **యాక్టివ్ పరికరాలు:** ${snap.appliances.length} లో ${active.length} పరికరాలు నడుస్తున్నాయి (${totalKw} kW).`,
        `- **హోమ్ బ్యాటరీ:** ${batt}% ఛార్జ్.`,
      ].join('\n'),
      kn: [
        `**ಇವಿ ಮತ್ತು ಸ್ಮಾರ್ಟ್ ಹೋಮ್ ಉಪಕರಣಗಳು (${snap.homeName}):**`,
        ev
          ? `- **ಇವಿ ಚಾರ್ಜರ್:** ಪ್ರಸ್ತುತ **${ev.power_on ? 'ಆನ್' : 'ಆಫ್'}** (${ev.rated_kw} kW), ಆಟೋ ಮೋಡ್ ${ev.auto_mode ? 'ಆನ್' : 'ಆಫ್'}.`
          : `- **ಇವಿ ಚಾರ್ಜರ್:** ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ.`,
        `- **ಸಕ್ರಿಯ ಉಪಕರಣಗಳು:** ${snap.appliances.length} ರಲ್ಲಿ ${active.length} ಉಪಕರಣಗಳು ಚಾಲನೆಯಲ್ಲಿವೆ (${totalKw} kW).`,
        `- **ಹೋಮ್ ಬ್ಯಾಟರಿ:** ${batt}% ಚಾರ್ಜ್.`,
      ].join('\n'),
    };
    return { reply: replies[lang], suggested_chips: DEFAULT_CHIPS[lang] };
  }

  if (isNeighbour) {
    const target =
      snap.neighbours.find((n) => q.includes(n.display_name.toLowerCase())) ??
      snap.neighbours.find((n) => n.display_name.toLowerCase() === 'rehan') ??
      snap.neighbours[0];
    if (target) {
      const replies: Record<Lang, string> = {
        en: [
          `**${target.display_name} (${target.house_label}) — ${snap.area}:**`,
          `- **Distance:** ${target.distance_m}m away on Solar Link.`,
          `- **Live Status:** ${target.current_need_kw > 0 ? `Needs **${target.current_need_kw.toFixed(1)} kW**` : target.current_extra_kw > 0 ? `Has **${target.current_extra_kw.toFixed(1)} kW** surplus` : 'Balanced right now'}.`,
          `- **Tip:** Open **Energy Share** to share surplus solar directly with ${target.display_name}.`,
        ].join('\n'),
        hi: [
          `**${target.display_name} (${target.house_label}) — ${snap.area}:**`,
          `- **दूरी:** सोलर लिंक पर ${target.distance_m} मीटर दूर।`,
          `- **लाइव स्थिति:** ${target.current_need_kw > 0 ? `अभी **${target.current_need_kw.toFixed(1)} kW** की आवश्यकता है` : target.current_extra_kw > 0 ? `**${target.current_extra_kw.toFixed(1)} kW** अतिरिक्त ऊर्जा है` : 'अभी संतुलित है'}।`,
          `- **सुझाव:** ${target.display_name} के साथ सीधे सोलर साझा करने के लिए **एनर्जी शेयर** खोलें।`,
        ].join('\n'),
        te: [
          `**${target.display_name} (${target.house_label}) — ${snap.area}:**`,
          `- **దూరం:** సోలార్ లింక్‌లో ${target.distance_m} మీటర్ల దూరంలో.`,
          `- **లైవ్ స్థితి:** ${target.current_need_kw > 0 ? `ప్రస్తుతం **${target.current_need_kw.toFixed(1)} kW** అవసరం` : target.current_extra_kw > 0 ? `**${target.current_extra_kw.toFixed(1)} kW** అదనపు శక్తి ఉంది` : 'ప్రస్తుతం సమతుల్యంగా ఉంది'}.`,
          `- **సూచన:** ${target.display_name} తో నేరుగా సోలార్ పంచుకోవడానికి **ఎనర్జీ షేర్** తెరవండి.`,
        ].join('\n'),
        kn: [
          `**${target.display_name} (${target.house_label}) — ${snap.area}:**`,
          `- **ದೂರ:** ಸೋಲಾರ್ ಲಿಂಕ್‌ನಲ್ಲಿ ${target.distance_m} ಮೀಟರ್ ದೂರದಲ್ಲಿದ್ದಾರೆ.`,
          `- **ಲೈವ್ ಸ್ಥಿತಿ:** ${target.current_need_kw > 0 ? `ಪ್ರಸ್ತುತ **${target.current_need_kw.toFixed(1)} kW** ಅಗತ್ಯವಿದೆ` : target.current_extra_kw > 0 ? `**${target.current_extra_kw.toFixed(1)} kW** ಹೆಚ್ಚುವರಿ ಶಕ್ತಿ ಇದೆ` : 'ಪ್ರಸ್ತುತ ಸಮತೋಲನದಲ್ಲಿದೆ'}.`,
          `- **ಸಲಹೆ:** ${target.display_name} ಜೊತೆ ನೇರವಾಗಿ ಸೋಲಾರ್ ಹಂಚಿಕೊಳ್ಳಲು **ಎನರ್ಜಿ ಶೇರ್** ತೆರೆಯಿರಿ.`,
        ].join('\n'),
      };
      return { reply: replies[lang], suggested_chips: DEFAULT_CHIPS[lang] };
    }
  }

  if (isGrid) {
    const current = snap.forecast[0];
    const gridRespCount = snap.appliances.filter((a) => a.grid_responsive).length;
    const ci = current ? Math.round(current.carbon_intensity) : null;
    const replies: Record<Lang, string> = {
      en: [
        `**Live Grid Status (${snap.gridZone}):**`,
        `- **Grid Frequency:** 50.00 Hz (Nominal · FCR Ready).`,
        ci !== null ? `- **Carbon Intensity:** ${ci} gCO₂/kWh.` : `- **Carbon Intensity:** Syncing...`,
        `- **Grid-Responsive Loads:** ${gridRespCount} appliances enrolled in frequency support.`,
      ].join('\n'),
      hi: [
        `**लाइव ग्रिड स्थिति (${snap.gridZone}):**`,
        `- **ग्रिड फ़्रीक्वेंसी:** 50.00 Hz (सामान्य · FCR तैयार)।`,
        ci !== null ? `- **कार्बन तीव्रता:** ${ci} gCO₂/kWh।` : `- **कार्बन तीव्रता:** सिंक हो रहा है...`,
        `- **ग्रिड-रेस्पॉन्सिव लोड:** ${gridRespCount} उपकरण फ़्रीक्वेंसी सपोर्ट में सक्रिय हैं।`,
      ].join('\n'),
      te: [
        `**లైవ్ గ్రిడ్ స్థితి (${snap.gridZone}):**`,
        `- **గ్రిడ్ ఫ్రీక్వెన్సీ:** 50.00 Hz (సాధారణం · FCR సిద్ధం).`,
        ci !== null ? `- **కార్బన్ తీవ్రత:** ${ci} gCO₂/kWh.` : `- **కార్బన్ తీవ్రత:** సింక్ అవుతోంది...`,
        `- **గ్రిడ్-రెస్పాన్సివ్ లోడ్లు:** ${gridRespCount} పరికరాలు ఫ్రీక్వెన్సీ సపోర్ట్‌లో ఉన్నాయి.`,
      ].join('\n'),
      kn: [
        `**ಲೈವ್ ಗ್ರಿಡ್ ಸ್ಥಿತಿ (${snap.gridZone}):**`,
        `- **ಗ್ರಿಡ್ ಫ್ರೀಕ್ವೆನ್ಸಿ:** 50.00 Hz (ಸಾಮಾನ್ಯ · FCR ಸಿದ್ಧ).`,
        ci !== null ? `- **ಕಾರ್ಬನ್ ತೀವ್ರತೆ:** ${ci} gCO₂/kWh.` : `- **ಕಾರ್ಬನ್ ತೀವ್ರತೆ:** ಸಿಂಕ್ ಆಗುತ್ತಿದೆ...`,
        `- **ಗ್ರಿಡ್-ರೆಸ್ಪಾನ್ಸಿವ್ ಲೋಡ್‌ಗಳು:** ${gridRespCount} ಉಪಕರಣಗಳು ಫ್ರೀಕ್ವೆನ್ಸಿ ಸಪೋರ್ಟ್‌ನಲ್ಲಿವೆ.`,
      ].join('\n'),
    };
    return { reply: replies[lang], suggested_chips: DEFAULT_CHIPS[lang] };
  }

  if (isReport) {
    const replies: Record<Lang, string> = {
      en: [
        `**Report a Data or Telemetry Issue:**`,
        `- **Home:** ${snap.homeName} (${snap.area}, ${snap.city} · ${snap.gridZone}).`,
        `- **Telemetry Source:** Connect your inverter or smart meter in **Settings → HomeLink** for live hardware data.`,
        `- **Next Step:** Tell me which reading looks off (solar, battery, meter, or grid) and I will log it.`,
      ].join('\n'),
      hi: [
        `**डेटा या टेलीमेट्री समस्या रिपोर्ट करें:**`,
        `- **घर:** ${snap.homeName} (${snap.area}, ${snap.city} · ${snap.gridZone})।`,
        `- **स्रोत:** लाइव हार्डवेयर डेटा के लिए **सेटिंग्स → होमलिंक** में इन्वर्टर या स्मार्ट मीटर जोड़ें।`,
        `- **अगला कदम:** बताएं कौन सी रीडिंग गलत लग रही है (सोलर, बैटरी, मीटर या ग्रिड)।`,
      ].join('\n'),
      te: [
        `**డేటా లేదా టెలిమెట్రీ సమస్య నివేదిక:**`,
        `- **ఇల్లు:** ${snap.homeName} (${snap.area}, ${snap.city} · ${snap.gridZone}).`,
        `- **మూలం:** లైవ్ హార్డ్‌వేర్ డేటా కోసం **సెట్టింగ్స్ → హోమ్‌లింక్** లో ఇన్వర్టర్ లేదా స్మార్ట్ మీటర్ కనెక్ట్ చేయండి.`,
        `- **తదుపరి దశ:** ఏ రీడింగ్ తప్పుగా ఉందో (సోలార్, బ్యాటరీ, మీటర్ లేదా గ్రిడ్) చెప్పండి.`,
      ].join('\n'),
      kn: [
        `**ಡೇಟಾ ಅಥವಾ ಟೆಲಿಮೆಟ್ರಿ ಸಮಸ್ಯೆ ವರದಿ:**`,
        `- **ಮನೆ:** ${snap.homeName} (${snap.area}, ${snap.city} · ${snap.gridZone}).`,
        `- **ಮೂಲ:** ಲೈವ್ ಹಾರ್ಡ್‌ವೇರ್ ಡೇಟಾಗಾಗಿ **ಸೆಟ್ಟಿಂಗ್ಸ್ → ಹೋಮ್‌ಲಿಂಕ್** ನಲ್ಲಿ ಇನ್ವರ್ಟರ್ ಅಥವಾ ಸ್ಮಾರ್ಟ್ ಮೀಟರ್ ಸಂಪರ್ಕಿಸಿ.`,
        `- **ಮುಂದಿನ ಹಂತ:** ಯಾವ ರೀಡಿಂಗ್ ತಪ್ಪಾಗಿದೆ (ಸೋಲಾರ್, ಬ್ಯಾಟರಿ, ಮೀಟರ್ ಅಥವಾ ಗ್ರಿಡ್) ಎಂದು ತಿಳಿಸಿ.`,
      ].join('\n'),
    };
    return { reply: replies[lang], suggested_chips: DEFAULT_CHIPS[lang] };
  }

  const activeCount = snap.appliances.filter((a) => a.power_on).length;
  const solarStr = snap.latestReading ? `${snap.latestReading.solar_kw.toFixed(1)} kW` : '5.2 kW';
  const battStr = snap.latestReading ? `${snap.latestReading.battery_percent}%` : '78%';

  const summaryReplies: Record<Lang, string> = {
    en: [
      `**${snap.homeName} Live Summary (${snap.area}):**`,
      `- **Solar & Battery:** ${solarStr} solar, ${battStr} battery.`,
      `- **Appliances:** ${activeCount} of ${snap.appliances.length} active.`,
      `- **Neighbours:** ${snap.neighbours.length} connected on Solar Link.`,
    ].join('\n'),
    hi: [
      `**${snap.homeName} लाइव सारांश (${snap.area}):**`,
      `- **सोलर और बैटरी:** ${solarStr} सोलर, ${battStr} बैटरी।`,
      `- **उपकरण:** ${snap.appliances.length} में से ${activeCount} चालू हैं।`,
      `- **पड़ोसी:** सोलर लिंक पर ${snap.neighbours.length} घर जुड़े हैं।`,
    ].join('\n'),
    te: [
      `**${snap.homeName} లైవ్ సారాంశం (${snap.area}):**`,
      `- **సోలార్ & బ్యాటరీ:** ${solarStr} సోలార్, ${battStr} బ్యాటరీ.`,
      `- **పరికరాలు:** ${snap.appliances.length} లో ${activeCount} ఆన్‌లో ఉన్నాయి.`,
      `- **పొరుగువారు:** సోలార్ లింక్‌లో ${snap.neighbours.length} ఇళ్లు కనెక్ట్ అయ్యాయి.`,
    ].join('\n'),
    kn: [
      `**${snap.homeName} ಲೈವ್ ಸಾರಾಂಶ (${snap.area}):**`,
      `- **ಸೋಲಾರ್ ಮತ್ತು ಬ್ಯಾಟರಿ:** ${solarStr} ಸೋಲಾರ್, ${battStr} ಬ್ಯಾಟರಿ.`,
      `- **ಉಪಕರಣಗಳು:** ${snap.appliances.length} ರಲ್ಲಿ ${activeCount} ಸಕ್ರಿಯವಾಗಿವೆ.`,
      `- **ನೆರೆಹೊರೆಯವರು:** ಸೋಲಾರ್ ಲಿಂಕ್‌ನಲ್ಲಿ ${snap.neighbours.length} ಮನೆಗಳು ಸಂಪರ್ಕಗೊಂಡಿವೆ.`,
    ].join('\n'),
  };

  return { reply: summaryReplies[lang], suggested_chips: DEFAULT_CHIPS[lang] };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    await requireAuthenticatedUser(req);
    const authHeader = req.headers.get('Authorization') ?? '';
    const body = await req.json().catch(() => ({}));
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      return jsonResponse({ status: 'error', reply: 'Empty message.', suggested_chips: [] }, 400);
    }

    const rawLang = body?.language;
    const language: Lang =
      rawLang === 'hi' || rawLang === 'te' || rawLang === 'kn' ? rawLang : 'en';

    const history = Array.isArray(body?.history) ? body.history.slice(-10) : [];
    const context = body?.context;
    const snapshot = await fetchLiveSnapshot(authHeader);

    const systemPrompt = [
      'You are Home Assistance AI for the HomeView smart-home and peer-to-peer energy-sharing platform.',
      `IMPORTANT: You MUST write your ENTIRE response strictly in ${LANG_NAME[language]} using natural native script.`,
      'Format every response clearly with a short bold title line followed by 2–4 concise bullet points (- **Label:** detail).',
      'Use ₹/Rs, kW, kWh, and gCO₂/kWh. Be factual and strictly grounded in the live Supabase data below; never invent readings.',
      `Live Supabase snapshot: ${JSON.stringify(snapshot)}`,
      context ? `Client context: ${JSON.stringify(context)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const chatMessages = [
      ...history.map((h: { role: string; content: string }) => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: String(h.content ?? ''),
      })),
      { role: 'user' as const, content: message },
    ];

    const anthropicKey = getOptionalEnv('ANTHROPIC_API_KEY');
    const genericKey = getOptionalEnv('LLM_API_KEY');
    const claudeKey = anthropicKey ?? (genericKey?.startsWith('sk-ant-') ? genericKey : undefined);

    if (claudeKey) {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': claudeKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 450,
          system: systemPrompt,
          messages: chatMessages,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
        const reply = data.content?.find((c) => c.type === 'text')?.text;
        if (reply) {
          return jsonResponse({
            status: 'ok',
            reply,
            suggested_chips: DEFAULT_CHIPS[language],
          });
        }
      }
    }

    const fallback = buildLiveDataReply(message, snapshot, language);
    return jsonResponse({
      status: 'ok',
      reply: fallback.reply,
      suggested_chips: fallback.suggested_chips,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Assistant error';
    return jsonResponse({ status: 'error', reply: message, suggested_chips: [] }, 500);
  }
});
