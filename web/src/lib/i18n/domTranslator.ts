import type { AppLanguage } from './translations';

type NonEnLang = Exclude<AppLanguage, 'en'>;
type Triplet = readonly [hi: string, te: string, kn: string];

function pick(lang: NonEnLang, [hi, te, kn]: Triplet): string {
  return lang === 'hi' ? hi : lang === 'te' ? te : kn;
}

/**
 * Comprehensive exact-match phrase dictionary covering every screen in HomeView
 * (Energy Share, Home Flow, Wallet, Settings, Appliances, Auth).
 */
const EXACT_PHRASES: Record<string, Triplet> = {
  // Energy Share — ShareFormCard & AskEnergyCard & AutoSharing & History
  'Share with a neighbour': ['पड़ोसी के साथ साझा करें', 'పొరుగువారితో పంచుకోండి', 'ನೆರೆಹೊರೆಯವರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳಿ'],
  'Give energy to a neighbour, or ask for some when you need it.': [
    'पड़ोसी को ऊर्जा दें, या जरूरत पड़ने पर उनसे मांगें।',
    'పొరుగువారికి శక్తిని ఇవ్వండి, లేదా అవసరమైనప్పుడు అడగండి.',
    'ನೆರೆಹೊರೆಯವರಿಗೆ ಶಕ್ತಿ ನೀಡಿ, ಅಥವಾ ಅಗತ್ಯವಿದ್ದಾಗ ಕೇಳಿ.',
  ],
  '1. Who': ['1. किसे', '1. ఎవరికి', '1. ಯಾರಿಗೆ'],
  'Anyone nearby': ['आस-पास कोई भी', 'దగ్గరలో ఉన్న ఎవరైనా', 'ಹತ್ತಿರದ ಯಾರಾದರೂ'],
  'First neighbour who needs it': [
    'पहला पड़ोसी जिसे जरूरत हो',
    'అవసరమైన మొదటి పొరుగువారు',
    'ಅಗತ್ಯವಿರುವ ಮೊದಲ ನೆರೆಹೊರೆಯವರು',
  ],
  'no need': ['जरूरत नहीं', 'అవసరం లేదు', 'ಅಗತ್ಯವಿಲ್ಲ'],
  '2. How much power': ['2. कितनी बिजली', '2. ఎంత విద్యుత్', '2. ಎಷ್ಟು ವಿದ್ಯುತ್'],
  '3. For how long': ['3. कितने समय के लिए', '3. ఎంత సమయం', '3. ಎಷ್ಟು ಸಮಯ'],
  '15 min': ['15 मिनट', '15 నిమి', '15 ನಿಮಿಷ'],
  '30 min': ['30 मिनट', '30 నిమి', '30 ನಿಮಿಷ'],
  '1 hour': ['1 घंटा', '1 గంట', '1 ಗಂಟೆ'],
  '2 hours': ['2 घंटे', '2 గంటలు', '2 ಗಂಟೆ'],
  'Sunset': ['सूर्यास्त', 'సూర్యాస్తమయం', 'ಸೂರ್ಯಾಸ್ತ'],
  '4. Price': ['4. कीमत', '4. ధర', '4. ಬೆಲೆ'],
  'Fair price': ['उचित मूल्य', 'సరసమైన ధర', 'ನ್ಯಾಯಯುತ ಬೆಲೆ'],
  'Low price': ['कम कीमत', 'తక్కువ ధర', 'ಕಡಿಮೆ ಬೆಲೆ'],
  'High price': ['अधिक कीमत', 'ఎక్కువ ధర', 'ಹೆಚ್ಚು ಬೆಲೆ'],
  'Fair price: your cost plus a small profit. Cheaper for your neighbour than the grid.': [
    'उचित मूल्य: आपकी लागत और थोड़ा लाभ। पड़ोसी के लिए ग्रिड से सस्ता।',
    'సరసమైన ధర: మీ ఖర్చు + చిన్న లాభం. పొరుగువారికి గ్రిడ్ కంటే చౌక.',
    'ನ್ಯಾಯಯುತ ಬೆಲೆ: ನಿಮ್ಮ ವೆಚ್ಚ + ಸಣ್ಣ ಲಾಭ. ನೆರೆಹೊರೆಯವರಿಗೆ ಗ್ರಿಡ್‌ಗಿಂತ ಅಗ್ಗ.',
  ],
  '5. Note (optional)': ['5. नोट (वैकल्पिक)', '5. గమనిక (ఐచ్ఛికం)', '5. ಟಿಪ್ಪಣಿ (ಐచ్ಛಿಕ)'],
  'I have extra solar this afternoon': [
    'आज दोपहर मेरे पास अतिरिक्त सोलर है',
    'ఈ మధ్యాహ్నం నా దగ్గర అదనపు సోలార్ ఉంది',
    'ಇಂದು ಮಧ್ಯಾಹ್ನ ನನ್ನ ಬಳಿ ಹೆಚ್ಚುವರಿ ಸೋಲಾರ್ ಇದೆ',
  ],
  'Allow using my battery if solar dips (above my reserve)': [
    'यदि सोलर कम हो तो मेरी बैटरी का उपयोग करने दें (रिज़र्व से ऊपर)',
    'సోలార్ తగ్గితే నా బ్యాటరీ వాడటానికి అనుమతించు (రిజర్వ్ కంటే ఎక్కువ)',
    'ಸೋಲಾರ್ ಕಡಿಮೆಯಾದರೆ ನನ್ನ ಬ್ಯಾಟರಿ ಬಳಸಲು ಅನುಮತಿಸಿ (ಮೀಸಲಿಗಿಂತ ಮೇಲೆ)',
  ],
  'Send offer': ['ऑफ़र भेजें', 'ఆఫర్ పంపండి', 'ಆಫರ್ ಕಳುಹಿಸಿ'],
  'Sending...': ['भेजा जा रहा है...', 'పంపుతోంది...', 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...'],
  'Ask for energy': ['ऊर्जा मांगें', 'శక్తిని అడగండి', 'ಶಕ್ತಿ ಕೇಳಿ'],
  'Ask a neighbour': ['पड़ोसी से मांगें', 'పొరుగువారిని అడగండి', 'ನೆರೆಹೊರೆಯವರನ್ನು ಕೇಳಿ'],
  'Need extra power? Ask nearby homes with surplus solar.': [
    'अतिरिक्त बिजली चाहिए? अतिरिक्त सोलर वाले नजदीकी घरों से मांगें।',
    'అదనపు విద్యుత్ కావాలా? అదనపు సోలార్ ఉన్న సమీప ఇళ్లను అడగండి.',
    'ಹೆಚ್ಚುವರಿ ವಿದ್ಯುತ್ ಬೇಕೇ? ಹೆಚ್ಚುವರಿ ಸೋಲಾರ್ ಇರುವ ಹತ್ತಿರದ ಮನೆಗಳನ್ನು ಕೇಳಿ.',
  ],
  'Send request': ['अनुरोध भेजें', 'అభ్యర్థన పంపండి', 'ವಿನಂತಿ ಕಳುಹಿಸಿ'],
  'Auto sharing': ['ऑटो शेयरिंग', 'ఆటో షేరింగ్', 'ಆಟೋ ಶೇರಿಂಗ್'],
  'Auto-sharing': ['ऑटो शेयरिंग', 'ఆటో షేరింగ్', 'ಆಟೋ ಶೇರಿಂಗ್'],
  'Sharing history': ['साझाकरण इतिहास', 'భాగస్వామ్య చరిత్ర', 'ಹಂಚಿಕೆ ಇತಿಹಾಸ'],
  'Incoming requests': ['आने वाले अनुरोध', 'వచ్చే అభ్యర్థనలు', 'ಬರುವ ವಿನಂತಿಗಳು'],
  'Active offers': ['सक्रिय ऑफ़र', 'యాక్టివ్ ఆఫర్లు', 'ಸಕ್ರಿಯ ಆಫರ್‌ಗಳು'],
  'Accept': ['स्वीकार करें', 'అంగీకరించు', 'ಸ್ವೀಕರಿಸಿ'],
  'Decline': ['अस्वीकार करें', 'తిరస్కరించు', 'ತಿರಸ್ಕರಿಸಿ'],
  'Cancel': ['रद्द करें', 'రద్దు చేయి', 'ರದ್ದುಮಾಡಿ'],
  'making now': ['अभी बन रहा है', 'ఇప్పుడు ఉత్పత్తి', 'ಈಗ ಉತ್ಪಾದನೆ'],
  'using now': ['अभी उपयोग हो रहा है', 'ఇప్పుడు వినియోగం', 'ಈಗ ಬಳಕೆ'],
  'shared in society': ['सोसाइटी में साझा', 'సొసైటీలో పంచినది', 'ಸೊಸೈಟಿಯಲ್ಲಿ ಹಂಚಿದ್ದು'],
  'bought from grid': ['ग्रिड से खरीदी', 'గ్రిడ్ నుండి కొన్నది', 'ಗ್ರಿಡ್‌ನಿಂದ ಖರೀದಿಸಿದ್ದು'],
  'Live 3D Colony': ['लाइव 3D कॉलोनी', 'లైవ్ 3D కాలనీ', 'ಲೈವ್ 3D ಕಾಲೋನಿ'],
  'Demo simulation: sharing is limited to neighbours and local EV stations (grid export is disabled). Real community sharing depends on your electricity company and state rules.': [
    'डेमो सिमुलेशन: साझाकरण पड़ोसियों और स्थानीय ईवी स्टेशनों तक सीमित है। वास्तविक कम्युनिटी शेयरिंग आपकी बिजली कंपनी और राज्य के नियमों पर निर्भर करती है।',
    'డెమో సిమ్యులేషన్: భాగస్వామ్యం పొరుగువారికి మరియు స్థానిక ఈవీ స్టేషన్లకు పరిమితం. అసలు షేరింగ్ మీ విద్యుత్ సంస్థ మరియు రాష్ట్ర నియమాలపై ఆధారపడి ఉంటుంది.',
    'ಡೆಮೊ ಸಿಮ್ಯುಲೇಶನ್: ಹಂಚಿಕೆ ನೆರೆಹೊರೆಯವರು ಮತ್ತು ಸ್ಥಳೀಯ ಇವಿ ಸ್ಟೇಷನ್‌ಗಳಿಗೆ ಸೀಮಿತವಾಗಿದೆ. ನಿಜವಾದ ಹಂಚಿಕೆ ನಿಮ್ಮ ವಿದ್ಯುತ್ ಕಂಪನಿ ಮತ್ತು ರಾಜ್ಯದ ನಿಯಮಗಳನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.',
  ],

  // Home Flow — full coverage
  "TODAY'S SOLAR STORY": ['आज की सोलर कहानी', 'నేటి సోలార్ కథ', 'ಇಂದಿನ ಸೋಲಾರ್ ಕಥೆ'],
  "Today's generation curve": ['आज का उत्पादन ग्राफ', 'నేటి ఉత్పత్తి గ్రాఫ్', 'ಇಂದಿನ ಉತ್ಪಾದನಾ ಗ್ರಾಫ್'],
  'Solar generation': ['सोलर उत्पादन', 'సోలార్ ఉత్పత్తి', 'ಸೋಲಾರ್ ಉತ್ಪಾದನೆ'],
  'Home use': ['घर का उपयोग', 'ఇంటి వినియోగం', 'ಮನೆಯ ಬಳಕೆ'],
  'Battery & export': ['बैटरी और निर्यात', 'బ్యాటరీ & ఎగుమతి', 'ಬ್ಯಾಟರಿ ಮತ್ತು ರಫ್ತು'],
  'Energy Loss:': ['ऊर्जा हानि:', 'శక్తి నష్టం:', 'ಶಕ್ತಿ ನಷ್ಟ:'],
  'Energy Dispatch Priority': ['ऊर्जा वितरण प्राथमिकता', 'శక్తి పంపిణీ ప్రాధాన్యత', 'ಶಕ್ತಿ ವಿತರಣಾ ಆದ್ಯತೆ'],
  '1. Home': ['1. घर', '1. ఇల్లు', '1. ಮನೆ'],
  '2. Battery': ['2. बैटरी', '2. బ్యాటరీ', '2. ಬ್ಯಾಟರಿ'],
  '3. Neighbours': ['3. पड़ोसी', '3. పొరుగువారు', '3. ನೆರೆಹೊರೆಯವರು'],
  '4. Grid export': ['4. ग्रिड निर्यात', '4. గ్రిడ్ ఎగుమతి', '4. ಗ್ರಿಡ್ ರಫ್ತು'],
  '5. Reduce generation': ['5. उत्पादन कम करें', '5. ఉత్పత్తిని తగ్గించండి', '5. ಉತ್ಪಾದನೆ ಕಡಿಮೆ ಮಾಡಿ'],
  'Active': ['सक्रिय', 'యాక్టివ్', 'ಸಕ್ರಿಯ'],
  'Idle': ['निष्क्रिय', 'నిష్క్రియం', 'ನಿಷ್ಕ್ರಿಯ'],
  'No surplus left to export to the grid.': [
    'ग्रिड को निर्यात करने के लिए कोई अतिरिक्त ऊर्जा नहीं बची है।',
    'గ్రిడ్‌కు ఎగుమతి చేయడానికి అదనపు శక్తి మిగలలేదు.',
    'ಗ್ರಿಡ್‌ಗೆ ರಫ್ತು ಮಾಡಲು ಯಾವುದೇ ಹೆಚ್ಚುವರಿ ಶಕ್ತಿ ಉಳಿದಿಲ್ಲ.',
  ],
  'Zero curtailment. All solar output is utilized.': [
    'कोई कटौती नहीं। सभी सोलर उत्पादन का उपयोग हो रहा है।',
    'కోత లేదు. మొత్తం సోలార్ ఉత్పత్తి వినియోగించబడుతోంది.',
    'ಯಾವುದೇ ಕಡಿತವಿಲ್ಲ. ಎಲ್ಲಾ ಸೋಲಾರ್ ಉತ್ಪಾದನೆಯನ್ನು ಬಳಸಲಾಗುತ್ತಿದೆ.',
  ],
  'Surplus Controls': ['अतिरिक्त ऊर्जा नियंत्रण', 'అదనపు శక్తి నియంత్రణలు', 'ಹೆಚ್ಚುವರಿ ಶಕ್ತಿ ನಿಯಂತ್ರಣಗಳು'],
  'Share with neighbours': ['पड़ोसियों के साथ साझा करें', 'పొరుగువారితో పంచుకోండి', 'ನೆರೆಹೊರೆಯವರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳಿ'],
  'P2P microgrid sharing': ['P2P माइक्रोग्रिड साझाकरण', 'P2P మైక్రోగ్రిడ్ షేరింగ్', 'P2P ಮೈಕ್ರೋಗ್ರಿಡ್ ಹಂಚಿಕೆ'],
  'Send extra to grid': ['अतिरिक्त ग्रिड को भेजें', 'అదనపు శక్తిని గ్రిడ్‌కు పంపండి', 'ಹೆಚ್ಚುವರಿ ಶಕ್ತಿಯನ್ನು ಗ್ರಿಡ್‌ಗೆ ಕಳುಹಿಸಿ'],
  'Net feed-in export': ['नेट फीड-इन निर्यात', 'నెట్ ఫీడ్-ఇన్ ఎగుమతి', 'ನೆಟ್ ಫೀಡ್-ಇನ್ ರಫ್ತು'],
  'Battery reserve threshold': ['बैटरी रिज़र्व सीमा', 'బ్యాటరీ రిజర్వ్ పరిమిತಿ', 'ಬ್ಯಾಟರಿ ಮೀಸಲು ಮಿತಿ'],
  'Fault Simulator': ['फ़ॉल्ट सिम्युलेटर', 'ఫాల్ట్ సిమ్యులేటర్', 'ಫಾಲ್ಟ್ ಸಿಮ್ಯುಲೇಟರ್'],
  'Chew main cable': ['मुख्य केबल क्षति', 'ప్రధాన కేబుల్ నష్టం', 'ಮುಖ್ಯ ಕೇಬಲ್ ಹಾನಿ'],
  'Sever String 1': ['स्ट्रिंग 1 टूटना', 'స్ట్రింగ్ 1 తెగడం', 'ಸ್ಟ್ರಿಂಗ್ 1 ಕಡಿತ'],
  'Partial Shading': ['आंशिक छाया', 'పాక్షిక నీడ', 'ಭಾಗಶಃ ನೆರಳು'],
  'Dirty Panels': ['गंदे पैनल', 'మురికి ప్యానెల్స్', 'ಕೊಳಕು ಪ್ಯಾನೆಲ್‌ಗಳು'],
  'Clear fault': ['फ़ॉल्ट साफ़ करें', 'ఫాల్ట్ క్లియర్ చేయండి', 'ಫಾಲ್ಟ್ ತೆರವುಗೊಳಿಸಿ'],
  'GRID': ['ग्रिड', 'గ్రిడ్', 'ಗ್ರಿಡ್'],
  'HOUSE': ['घर', 'ఇల్లు', 'ಮನೆ'],
  'BATTERY': ['बैटरी', 'ಬ್ಯಾಟరీ', 'ಬ್ಯಾಟರಿ'],
  'GW INVERTER': ['GW इन्वर्टर', 'GW ఇన్వర్టర్', 'GW ಇನ್ವರ್ಟರ್'],
  '— Standby': ['— स्टैंडबाय', '— స్టాండ్‌బై', '— ಸ್ಟ್ಯಾಂಡ್‌ಬೈ'],
  'Standby': ['स्टैंडबाय', 'స్టాండ్‌బై', 'ಸ್ಟ್ಯಾಂಡ್‌ಬೈ'],
  'Live Solar Flow': ['लाइव सोलर फ्लो', 'లైవ్ సోలార్ ఫ్లో', 'ಲೈವ್ ಸೋಲಾರ್ ಫ್ಲೋ'],
  'Solar Generation': ['सोलर उत्पादन', 'సోలార్ ఉత్పత్తి', 'ಸೋಲಾರ್ ಉತ್ಪಾದನೆ'],
  'Home Consumption': ['घर की खपत', 'ఇంటి వినియోగం', 'ಮನೆಯ ಬಳಕೆ'],
  'Battery Storage': ['बैटरी स्टोरेज', 'బ్యాటరీ స్టోరేజ్', 'ಬ್ಯಾಟರಿ ಸಂಗ್ರಹ'],
  'Grid Exchange': ['ग्रिड एक्सचेंज', 'గ్రిడ్ ఎక్స్చేంజ్', 'ಗ್ರಿಡ್ ವಿನಿಮಯ'],
  'Neighbours': ['पड़ोसी', 'పొరుగువారు', 'ನೆರೆಹೊರೆಯವರು'],
  'Solar': ['सोलर', 'సోలార్', 'ಸೋಲಾರ್'],
  'Battery': ['बैटरी', 'బ్యాటరీ', 'ಬ್ಯಾಟರಿ'],
  'Home': ['घर', 'ఇల్లు', 'ಮನೆ'],
  'Grid': ['ग्रिड', 'గ్రిడ్', 'ಗ್ರಿಡ್'],

  // Wallet
  'Where I get paid': ['मुझे भुगतान कहां मिलता है', 'నాకు చెల్లింపు ఎక్కడ అందుతుంది', 'ನನಗೆ ಪಾವತಿ ಎಲ್ಲಿ ಬರುತ್ತದೆ'],
  '+ Add UPI or bank': ['+ UPI या बैंक जोड़ें', '+ UPI లేదా బ్యాంక్ జోడించండి', '+ UPI ಅಥವಾ ಬ್ಯಾಂಕ್ ಸೇರಿಸಿ'],
  'No account added yet.': ['अभी तक कोई खाता नहीं जोड़ा गया।', 'ఇంకా ఖాతా జోడించబడలేదు.', 'ಇನ್ನೂ ಯಾವುದೇ ಖಾತೆ ಸೇರಿಸಿಲ್ಲ.'],
  'Transactions': ['लेन-देन', 'లావాదేవీలు', 'ವಹಿವಾಟುಗಳು'],
  'Export CSV': ['CSV निर्यात करें', 'CSV ఎగుమతి', 'CSV ರಫ್ತು ಮಾಡಿ'],
  'All': ['सभी', 'అన్నీ', 'ಎಲ್ಲಾ'],
  'Earned': ['कमाई', 'సంపాదన', 'ಗಳಿಕೆ'],
  'Spent': ['खर्च', 'ఖర్చు', 'ಖರ್ಚು'],
  'Withdrawals': ['निकासी', 'విత్‌డ్రాలు', 'ಹಿಂಪಡೆಯುವಿಕೆ'],
  'Ready': ['तैयार', 'సిద్ధం', 'ಸಿದ್ಧ'],
  'Coming soon': ['जल्द आ रहा है', 'త్వరలో', 'ಶೀಘ್ರದಲ್ಲೇ'],
  'Processing': ['प्रक्रिया में', 'ప్రాసెసింగ్', 'ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ'],
  'Sent': ['भेजा गया', 'పంపబడింది', 'ಕಳುಹಿಸಲಾಗಿದೆ'],
  'Failed': ['विफल', 'విఫలమైంది', 'ವಿಫಲವಾಗಿದೆ'],
  'Returned': ['वापस किया गया', 'తిరిగి వచ్చింది', 'ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ'],
  'How much?': ['कितनी राशि?', 'ఎంత మొత్తం?', 'ಎಷ್ಟು ಮೊತ್ತ?'],
  'Send to': ['किसे भेजें', 'ఎవరికి పంపాలి', 'ಯಾರಿಗೆ ಕಳುಹಿಸಬೇಕು'],
  'Check and confirm': ['जांचें और पुष्टि करें', 'తనిఖీ చేసి నిర్ధారించండి', 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ'],
  'Next': ['आगे', 'తదుపరి', 'ಮುಂದೆ'],
  'Back': ['पीछे', 'వెనుకకు', 'ಹಿಂದೆ'],
  'Save account': ['खाता सहेजें', 'ఖాతా సేవ్ చేయండి', 'ಖಾತೆ ಉಳಿಸಿ'],
  'Send OTP': ['OTP भेजें', 'OTP పంపండి', 'OTP ಕಳುಹಿಸಿ'],
  'Sent OTP': ['OTP भेजा गया', 'OTP పంపబడింది', 'OTP ಕಳುಹಿಸಲಾಗಿದೆ'],
  'Resend': ['पुनः भेजें', 'మళ్ళీ పంపు', 'ಮತ್ತೆ ಕಳುಹಿಸಿ'],
  'Confirm withdrawal': ['निकासी की पुष्टि करें', 'విత్‌డ్రా నిర్ధారించండి', 'ಹಿಂಪಡೆಯುವಿಕೆ ದೃಢೀಕರಿಸಿ'],
  'Show more': ['और दिखाएं', 'మరిన్ని చూపించు', 'ಇನ್ನಷ್ಟು ತೋರಿಸಿ'],
  'Copy receipt': ['रसीद कॉपी करें', 'రసీదు కాపీ చేయండి', 'ರಸೀದಿ ಕಾಪಿ ಮಾಡಿ'],
  'View in Energy Share': ['एनर्जी शेयर में देखें', 'ఎనర్జీ షేర్‌లో చూడండి', 'ಎನರ್ಜಿ ಶೇರ್‌ನಲ್ಲಿ ನೋಡಿ'],
  'No money movement yet. Share energy to start earning.': [
    'अभी कोई लेन-देन नहीं। कमाई शुरू करने के लिए ऊर्जा साझा करें।',
    'ఇంకా లావాదేవీలు లేవు. సంపాదన ప్రారంభించడానికి శక్తిని పంచండి.',
    'ಇನ್ನೂ ಯಾವುದೇ ವಹಿವಾಟು ಇಲ್ಲ. ಗಳಿಸಲು ಶಕ್ತಿ ಹಂಚಿಕೊಳ್ಳಿ.',
  ],
  'Earnings can take about a day to become ready. Sharing and selling depend on your electricity company and state rules. Earnings may be taxable; please check with your tax adviser.': [
    'कमाई तैयार होने में लगभग एक दिन लग सकता है। साझाकरण आपकी बिजली कंपनी और राज्य के नियमों पर निर्भर करता है।',
    'సంపాదన సిద్ధం కావడానికి సుమారు ఒక రోజు పట్టవచ్చు. భాగస్వామ్యం మీ విద్యుత్ సంస్థ మరియు రాష్ట్ర నియమాలపై ఆధారపడి ఉంటుంది.',
    'ಗಳಿಕೆ ಸಿದ್ಧವಾಗಲು ಸುಮಾರು ಒಂದು ದಿನ ಬೇಕಾಗಬಹುದು. ಹಂಚಿಕೆ ನಿಮ್ಮ ವಿದ್ಯುತ್ ಕಂಪನಿ ಮತ್ತು ರಾಜ್ಯದ ನಿಯಮಗಳನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.',
  ],

  // Settings — Location, HomeLink, Account
  'Home details & location': ['घर का विवरण और स्थान', 'ఇంటి వివరాలు & స్థానం', 'ಮನೆಯ ವಿವರಗಳು ಮತ್ತು ಸ್ಥಳ'],
  'Update your address and grid zone for accurate local solar and carbon data.': [
    'सटीक स्थानीय सोलर और कार्बन डेटा के लिए अपना पता और ग्रिड ज़ोन अपडेट करें।',
    'ఖచ్చితమైన స్థానిక సోలార్ మరియు కార్బన్ డేటా కోసం మీ చిరునామా మరియు గ్రిడ్ జోన్‌ను అప్‌డేట్ చేయండి.',
    'ನಿಖರವಾದ ಸ್ಥಳೀಯ ಸೋಲಾರ್ ಮತ್ತು ಕಾರ್ಬನ್ ಡೇಟಾಗಾಗಿ ನಿಮ್ಮ ವಿಳಾಸ ಮತ್ತು ಗ್ರಿಡ್ ವಲಯವನ್ನು ನವೀಕರಿಸಿ.',
  ],
  'Resident name': ['निवासी का नाम', 'నివాసి పేరు', 'ನಿವಾಸಿಯ ಹೆಸರು'],
  'Home name': ['घर का नाम', 'ఇంటి పేరు', 'ಮನೆಯ ಹೆಸರು'],
  'Country': ['देश', 'దేశం', 'ದೇಶ'],
  'State': ['राज्य', 'రాష్ట్రం', 'ರಾಜ್ಯ'],
  'City': ['शहर', 'నగరం', 'ನಗರ'],
  'Colony / Area': ['कॉलोनी / क्षेत्र', 'కాలనీ / ప్రాంతం', 'ಕಾಲೋನಿ / ಪ್ರದೇಶ'],
  'Colony / area': ['कॉलोनी / क्षेत्र', 'కాలనీ / ప్రాంతం', 'ಕಾಲೋನಿ / ಪ್ರದೇಶ'],
  'Home address': ['घर का पता', 'ఇంటి చిరునామా', 'ಮನೆಯ ವಿಳಾಸ'],
  'Save details': ['विवरण सहेजें', 'వివరాలు సేవ్ చేయండి', 'ವಿವರಗಳನ್ನು ಉಳಿಸಿ'],
  'Grid zone': ['ग्रिड ज़ोन', 'గ్రిడ్ జోన్', 'ಗ್ರಿಡ್ ವಲಯ'],
  'Carbon intensity': ['कार्बन तीव्रता', 'కార్బన్ తీవ్రత', 'ಕಾರ್ಬನ್ ತೀವ್ರತೆ'],
  'Home summary': ['घर का सारांश', 'ఇంటి సారాంశం', 'ಮನೆಯ ಸಾರಾಂಶ'],
  'Personal details': ['व्यक्तिगत विवरण', 'వ్యక్తిగత వివరాలు', 'ವೈಯಕ್ತಿಕ ವಿವರಗಳು'],
  'Update your personal settings.': ['अपनी व्यक्तिगत सेटिंग्स अपडेट करें।', 'మీ వ్యక్తిగత సెట్టింగ్స్‌ను అప్‌డేట్ చేయండి.', 'ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಸೆಟ್ಟಿಂಗ್ಸ್‌ಗಳನ್ನು ನವೀಕರಿಸಿ.'],
  'Full name': ['पूरा नाम', 'పూర్తి పేరు', 'ಪೂರ್ಣ ಹೆಸರು'],
  'Email': ['ईमेल', 'ఇమెయిల్', 'ಇಮೇಲ್'],
  'Organization': ['संस्था', 'సంస్థ', 'ಸಂಸ್ಥೆ'],
  'Save': ['सहेजें', 'సేవ్ చేయండి', 'ಉಳಿಸಿ'],
  'Delete account': ['खाता हटाएं', 'ఖాతాను తొలగించండి', 'ಖಾತೆ ಅಳಿಸಿ'],
  'Changes will take effect immediately.': ['बदलाव तुरंत लागू होंगे।', 'మార్పులు వెంటనే అమలులోకి వస్తాయి.', 'ಬದಲಾವಣೆಗಳು ತಕ್ಷಣವೇ ಜಾರಿಗೆ ಬರುತ್ತವೆ.'],
  'Contact us to change your email.': ['अपना ईमेल बदलने के लिए हमसे संपर्क करें।', 'మీ ఇమెయిల్ మార్చడానికి మమ్మల్ని సంప్రదించండి.', 'ನಿಮ್ಮ ಇಮೇಲ್ ಬದಲಾಯಿಸಲು ನಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಿ.'],
  'Solar inverter': ['सोलर इन्वर्टर', 'సోలార్ ఇన్వర్టర్', 'ಸೋಲಾರ್ ಇನ್ವರ್ಟರ್'],
  'Smart meter': ['स्मार्ट मीटर', 'స్మార్ట్ మీటర్', 'ಸ್ಮಾರ್ಟ್ ಮೀಟರ್'],
  'Brand': ['ब्रांड', 'బ్రాండ్', 'ಬ್ರಾಂಡ್'],
  'Access key': ['एक्सेस कुंजी', 'యాక్సెస్ కీ', 'ಆ್ಯಕ್ಸೆಸ್ ಕೀ'],
  'Plant / site ID': ['प्लांट / साइट आईडी', 'ప్లాంట్ / సైట్ ఐడి', 'ಪ್ಲಾಂಟ್ / ಸೈಟ್ ಐಡಿ'],
  'Meter type': ['मीटर प्रकार', 'మీటర్ రకం', 'ಮೀಟರ್ ಪ್ರಕಾರ'],
  'Meter web address': ['मीटर वेब पता', 'మీటర్ వెబ్ చిరునామా', 'ಮೀಟರ್ ವೆಬ್ ವಿಳಾಸ'],
  'Connect': ['कनेक्ट करें', 'కనెక్ట్ చేయండి', 'ಸಂಪರ್ಕಿಸಿ'],
  'Last 7 Days': ['पिछले 7 दिन', 'గత 7 రోజులు', 'ಕಳೆದ 7 ದಿನಗಳು'],
  'FCR Ready': ['FCR तैयार', 'FCR సిద్ధం', 'FCR ಸಿದ್ಧ'],

  // Auth
  'Sign in to App': ['ऐप में साइन इन करें', 'యాప్‌లో సైన్ ఇన్ చేయండి', 'ಆ್ಯಪ್‌ಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ'],
  'Continue with Google': ['Google के साथ जारी रखें', 'Google తో కొనసాగండి', 'Google ನೊಂದಿಗೆ ಮುಂದುವರಿಸಿ'],
  'Continue with Apple': ['Apple के साथ जारी रखें', 'Apple తో కొనసాగండి', 'Apple ನೊಂದಿಗೆ ಮುಂದುವರಿಸಿ'],
};

const ENTITY_REPLACEMENTS: ReadonlyArray<readonly [RegExp, Triplet]> = [
  [/\bRam Charan\b/g, ['राम चरण', 'రామ్ చరణ్', 'ರಾಮ್ ಚರಣ್']],
  [/\bRehan\b/g, ['रेहान', 'రెహాన్', 'ರೆಹಾನ್']],
  [/\bRahat\b/g, ['राहत', 'రాహత్', 'ರಾಹತ್']],
  [/\bSunny\b/g, ['सनी', 'సన్నీ', 'ಸನ್ನಿ']],
  [/\bVenu\b/g, ['वेणु', 'వేణు', 'ವೇಣು']],
  [/\bGanesh\b/g, ['गणेश', 'గణేష్', 'ಗಣೇಶ್']],
  [/\bSushanth\b/g, ['सुशांत', 'సుశాంత్', 'ಸುಶಾಂತ್']],
  [/\bAbhilash\b/g, ['अभिलाष', 'అభిలాష్', 'ಅಭಿಲಾಷ್']],
  [/\bAbhi lash\b/g, ['अभिलाष', 'అభిలాష్', 'ಅಭಿಲಾಷ್']],
  [/\bHouse (\d+)\b/g, ['हाउस $1', 'హౌస్ $1', 'ಹೌಸ್ $1']],
  [/\bMy House\b/g, ['मेरा घर', 'నా ఇల్లు', 'ನನ್ನ ಮನೆ']],
  [/\bBengaluru\b/g, ['बेंगलुरु', 'బెంగళూరు', 'ಬೆಂಗಳೂರು']],
  [/\bKarnataka\b/g, ['कर्नाटक', 'కర్ణాటక', 'ಕರ್ನಾಟಕ']],
  [/\bIndia\b/g, ['भारत', 'భారతదేశం', 'ಭಾರತ']],
  [/\bMahalakshmi Layout\b/g, ['महालक्ष्मी लेआउट', 'మహాలక్ష్మి లేఅవుట్', 'ಮಹಾಲಕ್ಷ್ಮಿ ಲೇಔಟ್']],
  [/\bCoal\b/g, ['कोयला', 'బొగ్గు', 'ಕಲ್ಲಿದ್ದಲು']],
  [/\bMixed\b/g, ['मिश्रित', 'మిశ్రమం', 'ಮಿಶ್ರ']],
];

function translateDynamicString(raw: string, lang: NonEnLang): string {
  const trimmed = raw.trim();
  if (!trimmed) return raw;

  const exact = EXACT_PHRASES[trimmed];
  if (exact) {
    return raw.replace(trimmed, pick(lang, exact));
  }

  let out = raw;

  out = out
    .replace(
      /Your panels are generating ([\d.]+)\s*kW\.\s*Home use is ([\d.]+)\s*kW\.\s*Charging battery at ([\d.]+)\s*kW \((\d+%)\)\.\s*([\d.]+)\s*kW is powering (\d+) neighbours\.?/gi,
      (_, gen: string, use: string, chg: string, pct: string, nkw: string, ncnt: string) =>
        lang === 'hi'
          ? `आपके पैनल ${gen} kW बना रहे हैं। घर का उपयोग ${use} kW है। बैटरी ${chg} kW (${pct}) पर चार्ज हो रही है। ${nkw} kW से ${ncnt} पड़ोसियों को बिजली मिल रही है।`
          : lang === 'te'
            ? `మీ ప్యానెల్స్ ${gen} kW ఉత్పత్తి చేస్తున్నాయి. ఇంటి వినియోగం ${use} kW. బ్యాటరీ ${chg} kW (${pct}) వద్ద ఛార్జ్ అవుతోంది. ${nkw} kW తో ${ncnt} పొరుగువారికి విద్యుత్ అందుతోంది.`
            : `ನಿಮ್ಮ ಪ್ಯಾನೆಲ್‌ಗಳು ${gen} kW ಉತ್ಪಾದಿಸುತ್ತಿವೆ. ಮನೆಯ ಬಳಕೆ ${use} kW. ಬ್ಯಾಟರಿ ${chg} kW (${pct}) ನಲ್ಲಿ ಚಾರ್ಜ್ ಆಗುತ್ತಿದೆ. ${nkw} kW ನಿಂದ ${ncnt} ನೆರೆಹೊರೆಯವರಿಗೆ ವಿದ್ಯುತ್ ಪೂರೈಕೆಯಾಗುತ್ತಿದೆ.`
    )
    .replace(
      /HomeView 24-hour solar generation & home dispatch · Peak ([\d.]+)\s*kW/gi,
      (_, pk: string) =>
        lang === 'hi'
          ? `HomeView 24-घंटे सोलर उत्पादन और वितरण · अधिकतम ${pk} kW`
          : lang === 'te'
            ? `HomeView 24-గంటల సోలార్ ఉత్పత్తి & పంపిణీ · గరిష్టం ${pk} kW`
            : `HomeView 24-ಗಂಟೆಯ ಸೋಲಾರ್ ಉತ್ಪಾದನೆ ಮತ್ತು ವಿತರಣೆ · ಗರಿಷ್ಠ ${pk} kW`
    )
    .replace(/Sharing ([\d.]+)\s*kW with (\d+) nearby neighbours\.?/gi, (_, kw: string, cnt: string) =>
      lang === 'hi'
        ? `${cnt} नजदीकी पड़ोसियों के साथ ${kw} kW साझा किया जा रहा है।`
        : lang === 'te'
          ? `${cnt} సమీప పొరుగువారితో ${kw} kW పంచుకుంటున్నారు.`
          : `${cnt} ಹತ್ತಿರದ ನೆರೆಹೊರೆಯವರೊಂದಿಗೆ ${kw} kW ಹಂಚಿಕೊಳ್ಳಲಾಗುತ್ತಿದೆ.`
    )
    .replace(/\bneeds ([\d.]+)\s*kW\b/gi, (_, kw: string) =>
      lang === 'hi' ? `${kw} kW की जरूरत` : lang === 'te' ? `${kw} kW అవసరం` : `${kw} kW ಅಗತ್ಯ`
    )
    .replace(/\b(\d+)m away\b/gi, (_, m: string) =>
      lang === 'hi' ? `${m} मी दूर` : lang === 'te' ? `${m} మీ దూరం` : `${m} ಮೀ ದೂರ`
    )
    .replace(/\bRange:\s*([\d.]+)\s*kW to ([\d.]+)\s*kW\b/gi, (_, a: string, b: string) =>
      lang === 'hi'
        ? `सीमा: ${a} kW से ${b} kW`
        : lang === 'te'
          ? `పరిధి: ${a} kW నుండి ${b} kW`
          : `ವ್ಯಾಪ್ತಿ: ${a} kW ರಿಂದ ${b} kW`
    )
    .replace(
      /\bYou can give up to ([\d.]+)\s*kW right now \(extra solar plus battery above your reserve\)\.?/gi,
      (_, kw: string) =>
        lang === 'hi'
          ? `आप अभी ${kw} kW तक दे सकते हैं (अतिरिक्त सोलर + रिज़र्व से ऊपर बैटरी)।`
          : lang === 'te'
            ? `మీరు ఇప్పుడు ${kw} kW వరకు ఇవ్వవచ్చు (అదనపు సోలార్ + రిజర్వ్ కంటే ఎక్కువ బ్యాటరీ).`
            : `ನೀವು ಈಗ ${kw} kW ವರೆಗೆ ನೀಡಬಹುದು (ಹೆಚ್ಚುವರಿ ಸೋಲಾರ್ + ಮೀಸಲಿಗಿಂತ ಮೇಲಿನ ಬ್ಯಾಟರಿ).`
    )
    .replace(/\buntil about ([\d:]+\s*[AP]M)\b/gi, (_, time: string) =>
      lang === 'hi'
        ? `लगभग ${time} तक`
        : lang === 'te'
          ? `సుమారు ${time} వరకు`
          : `ಸುಮಾರು ${time} ರವರೆಗೆ`
    )
    .replace(/\bEarned from (.+)/g, (_, who: string) =>
      lang === 'hi'
        ? `${who} से कमाई`
        : lang === 'te'
          ? `${who} నుండి సంపాదన`
          : `${who} ಅವರಿಂದ ಗಳಿಕೆ`
    )
    .replace(/\bPaid (.+) for energy\b/g, (_, who: string) =>
      lang === 'hi'
        ? `${who} को ऊर्जा के लिए भुगतान`
        : lang === 'te'
          ? `${who} కు శక్తి కోసం చెల్లింపు`
          : `${who} ಅವರಿಗೆ ಶಕ್ತಿಗಾಗಿ ಪಾವತಿ`
    )
    .replace(/\b(\d+) entries\b/g, (_, n: string) =>
      lang === 'hi' ? `${n} प्रविष्टियाँ` : lang === 'te' ? `${n} ఎంట్రీలు` : `${n} ನಮೂದುಗಳು`
    )
    .replace(
      /\bEquivalent to absorbing carbon equal to ([\d.]+) mature tree-months\.?/gi,
      (_, n: string) =>
        lang === 'hi'
          ? `${n} परिपक्व पेड़ों द्वारा अवशोषित कार्बन के बराबर।`
          : lang === 'te'
            ? `${n} పెద్ద చెట్లు శోషించే కార్బన్‌కు సమానం.`
            : `${n} ದೊಡ್ಡ ಮರಗಳು ಹೀರಿಕೊಳ್ಳುವ ಕಾರ್ಬನ್‌ಗೆ ಸಮಾನ.`
    );

  for (const [pattern, triplet] of ENTITY_REPLACEMENTS) {
    out = out.replace(pattern, pick(lang, triplet));
  }

  return out;
}

interface MutatedRecord {
  orig: string;
  translated: string;
}

const mutatedTextMap = new WeakMap<Text, MutatedRecord>();
const mutatedPlaceholderMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, MutatedRecord>();

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE']);

function shouldSkipNode(node: Node): boolean {
  let parent = node.parentElement;
  while (parent) {
    if (SKIP_TAGS.has(parent.tagName)) return true;
    if (parent.getAttribute('data-no-translate') === 'true') return true;
    parent = parent.parentElement;
  }
  return false;
}

export function applyDomTranslation(root: HTMLElement, lang: AppLanguage): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;

  while (node) {
    if (!shouldSkipNode(node)) {
      const current = node.nodeValue ?? '';
      const rec = mutatedTextMap.get(node);

      // Determine the true English source only if we mutated it ourselves;
      // if React changed the text node underneath us, treat `current` as the fresh source!
      const sourceText = rec && current === rec.translated ? rec.orig : current;

      if (lang === 'en') {
        if (rec && current === rec.translated) {
          node.nodeValue = rec.orig;
        }
        mutatedTextMap.delete(node);
      } else {
        const translated = translateDynamicString(sourceText, lang);
        if (translated !== sourceText) {
          if (current !== translated) {
            node.nodeValue = translated;
          }
          mutatedTextMap.set(node, { orig: sourceText, translated });
        } else if (rec) {
          mutatedTextMap.delete(node);
        }
      }
    }
    node = walker.nextNode() as Text | null;
  }

  const inputs = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'input[placeholder], textarea[placeholder]'
  );
  inputs.forEach((el) => {
    const current = el.placeholder;
    const rec = mutatedPlaceholderMap.get(el);
    const sourceText = rec && current === rec.translated ? rec.orig : current;

    if (lang === 'en') {
      if (rec && current === rec.translated) {
        el.placeholder = rec.orig;
      }
      mutatedPlaceholderMap.delete(el);
    } else {
      const translated = translateDynamicString(sourceText, lang);
      if (translated !== sourceText) {
        if (current !== translated) {
          el.placeholder = translated;
        }
        mutatedPlaceholderMap.set(el, { orig: sourceText, translated });
      } else if (rec) {
        mutatedPlaceholderMap.delete(el);
      }
    }
  });
}
