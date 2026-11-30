// Language catalog (~75 languages, excluding Bhojpuri), translated spoken prompts, and whole-word Yes/No detection.

window.DIHADI_LANGUAGES = [
  // 6 languages with translated spoken prompts
  { code: "en-IN", base: "en", name: "English", native: "English", hasPrompts: true, rtl: false },
  { code: "hi-IN", base: "hi", name: "Hindi", native: "हिन्दी", hasPrompts: true, rtl: false },
  { code: "te-IN", base: "te", name: "Telugu", native: "తెలుగు", hasPrompts: true, rtl: false },
  { code: "ta-IN", base: "ta", name: "Tamil", native: "தமிழ்", hasPrompts: true, rtl: false },
  { code: "bn-IN", base: "bn", name: "Bengali", native: "বাংলা", hasPrompts: true, rtl: false },
  { code: "mr-IN", base: "mr", name: "Marathi", native: "मराठी", hasPrompts: true, rtl: false },

  // Other Indian languages (prompts in English; speech input uses chosen language)
  { code: "gu-IN", base: "gu", name: "Gujarati", native: "ગુજરાતી", hasPrompts: false, rtl: false },
  { code: "kn-IN", base: "kn", name: "Kannada", native: "ಕನ್ನಡ", hasPrompts: false, rtl: false },
  { code: "ml-IN", base: "ml", name: "Malayalam", native: "മലയാളം", hasPrompts: false, rtl: false },
  { code: "pa-IN", base: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ", hasPrompts: false, rtl: false },
  { code: "or-IN", base: "or", name: "Odia", native: "ଓଡ଼ିଆ", hasPrompts: false, rtl: false },
  { code: "as-IN", base: "as", name: "Assamese", native: "অসমীয়া", hasPrompts: false, rtl: false },
  { code: "ur-IN", base: "ur", name: "Urdu", native: "اردو", hasPrompts: false, rtl: true },
  { code: "ne-NP", base: "ne", name: "Nepali", native: "नेपाली", hasPrompts: false, rtl: false },
  { code: "kok-IN", base: "kok", name: "Konkani", native: "कोंकणी", hasPrompts: false, rtl: false },
  { code: "mai-IN", base: "mai", name: "Maithili", native: "मैथिली", hasPrompts: false, rtl: false },
  { code: "sd-IN", base: "sd", name: "Sindhi", native: "سنڌي", hasPrompts: false, rtl: true },
  { code: "ks-IN", base: "ks", name: "Kashmiri", native: "کٲشُر", hasPrompts: false, rtl: true },
  { code: "doi-IN", base: "doi", name: "Dogri", native: "डोगरी", hasPrompts: false, rtl: false },
  { code: "mni-IN", base: "mni", name: "Manipuri", native: "মৈতৈলোন্", hasPrompts: false, rtl: false },
  { code: "sa-IN", base: "sa", name: "Sanskrit", native: "संस्कृतम्", hasPrompts: false, rtl: false },
  { code: "sat-IN", base: "sat", name: "Santali", native: "ᱥᱟᱱᱛᱟᱲᱤ", hasPrompts: false, rtl: false },
  { code: "brx-IN", base: "brx", name: "Bodo", native: "बर'", hasPrompts: false, rtl: false },
  { code: "si-LK", base: "si", name: "Sinhala", native: "සිංහල", hasPrompts: false, rtl: false },

  // Widely spoken world languages
  { code: "en-US", base: "en", name: "English (US)", native: "English (US)", hasPrompts: true, rtl: false },
  { code: "en-GB", base: "en", name: "English (UK)", native: "English (UK)", hasPrompts: true, rtl: false },
  { code: "es-ES", base: "es", name: "Spanish", native: "Español", hasPrompts: false, rtl: false },
  { code: "es-MX", base: "es", name: "Spanish (Mexico)", native: "Español (México)", hasPrompts: false, rtl: false },
  { code: "fr-FR", base: "fr", name: "French", native: "Français", hasPrompts: false, rtl: false },
  { code: "de-DE", base: "de", name: "German", native: "Deutsch", hasPrompts: false, rtl: false },
  { code: "pt-BR", base: "pt", name: "Portuguese (Brazil)", native: "Português (Brasil)", hasPrompts: false, rtl: false },
  { code: "pt-PT", base: "pt", name: "Portuguese", native: "Português", hasPrompts: false, rtl: false },
  { code: "it-IT", base: "it", name: "Italian", native: "Italiano", hasPrompts: false, rtl: false },
  { code: "nl-NL", base: "nl", name: "Dutch", native: "Nederlands", hasPrompts: false, rtl: false },
  { code: "ru-RU", base: "ru", name: "Russian", native: "Русский", hasPrompts: false, rtl: false },
  { code: "uk-UA", base: "uk", name: "Ukrainian", native: "Українська", hasPrompts: false, rtl: false },
  { code: "pl-PL", base: "pl", name: "Polish", native: "Polski", hasPrompts: false, rtl: false },
  { code: "tr-TR", base: "tr", name: "Turkish", native: "Türkçe", hasPrompts: false, rtl: false },
  { code: "ar-SA", base: "ar", name: "Arabic", native: "العربية", hasPrompts: false, rtl: true },
  { code: "ar-EG", base: "ar", name: "Arabic (Egypt)", native: "العربية (مصر)", hasPrompts: false, rtl: true },
  { code: "fa-IR", base: "fa", name: "Persian", native: "فارسی", hasPrompts: false, rtl: true },
  { code: "he-IL", base: "he", name: "Hebrew", native: "עברית", hasPrompts: false, rtl: true },
  { code: "ps-AF", base: "ps", name: "Pashto", native: "پښتو", hasPrompts: false, rtl: true },
  { code: "zh-CN", base: "zh", name: "Chinese (Mandarin)", native: "中文 (简体)", hasPrompts: false, rtl: false },
  { code: "zh-TW", base: "zh", name: "Chinese (Traditional)", native: "中文 (繁體)", hasPrompts: false, rtl: false },
  { code: "yue-HK", base: "yue", name: "Cantonese", native: "粵語", hasPrompts: false, rtl: false },
  { code: "ja-JP", base: "ja", name: "Japanese", native: "日本語", hasPrompts: false, rtl: false },
  { code: "ko-KR", base: "ko", name: "Korean", native: "한국어", hasPrompts: false, rtl: false },
  { code: "vi-VN", base: "vi", name: "Vietnamese", native: "Tiếng Việt", hasPrompts: false, rtl: false },
  { code: "th-TH", base: "th", name: "Thai", native: "ไทย", hasPrompts: false, rtl: false },
  { code: "id-ID", base: "id", name: "Indonesian", native: "Bahasa Indonesia", hasPrompts: false, rtl: false },
  { code: "ms-MY", base: "ms", name: "Malay", native: "Bahasa Melayu", hasPrompts: false, rtl: false },
  { code: "fil-PH", base: "fil", name: "Filipino", native: "Filipino", hasPrompts: false, rtl: false },
  { code: "my-MM", base: "my", name: "Burmese", native: "မြန်မာဘာသာ", hasPrompts: false, rtl: false },
  { code: "km-KH", base: "km", name: "Khmer", native: "ភាសាខ្មែរ", hasPrompts: false, rtl: false },
  { code: "lo-LA", base: "lo", name: "Lao", native: "ລາວ", hasPrompts: false, rtl: false },
  { code: "sw-KE", base: "sw", name: "Swahili", native: "Kiswahili", hasPrompts: false, rtl: false },
  { code: "am-ET", base: "am", name: "Amharic", native: "አማርኛ", hasPrompts: false, rtl: false },
  { code: "ha-NG", base: "ha", name: "Hausa", native: "Hausa", hasPrompts: false, rtl: false },
  { code: "yo-NG", base: "yo", name: "Yoruba", native: "Yorùbá", hasPrompts: false, rtl: false },
  { code: "ig-NG", base: "ig", name: "Igbo", native: "Igbo", hasPrompts: false, rtl: false },
  { code: "zu-ZA", base: "zu", name: "Zulu", native: "isiZulu", hasPrompts: false, rtl: false },
  { code: "af-ZA", base: "af", name: "Afrikaans", native: "Afrikaans", hasPrompts: false, rtl: false },
  { code: "el-GR", base: "el", name: "Greek", native: "Ελληνικά", hasPrompts: false, rtl: false },
  { code: "ro-RO", base: "ro", name: "Romanian", native: "Română", hasPrompts: false, rtl: false },
  { code: "cs-CZ", base: "cs", name: "Czech", native: "Čeština", hasPrompts: false, rtl: false },
  { code: "sk-SK", base: "sk", name: "Slovak", native: "Slovenčina", hasPrompts: false, rtl: false },
  { code: "hu-HU", base: "hu", name: "Hungarian", native: "Magyar", hasPrompts: false, rtl: false },
  { code: "sv-SE", base: "sv", name: "Swedish", native: "Svenska", hasPrompts: false, rtl: false },
  { code: "nb-NO", base: "nb", name: "Norwegian", native: "Norsk", hasPrompts: false, rtl: false },
  { code: "da-DK", base: "da", name: "Danish", native: "Dansk", hasPrompts: false, rtl: false },
  { code: "fi-FI", base: "fi", name: "Finnish", native: "Suomi", hasPrompts: false, rtl: false },
  { code: "bg-BG", base: "bg", name: "Bulgarian", native: "Български", hasPrompts: false, rtl: false },
  { code: "sr-RS", base: "sr", name: "Serbian", native: "Српски", hasPrompts: false, rtl: false },
  { code: "hr-HR", base: "hr", name: "Croatian", native: "Hrvatski", hasPrompts: false, rtl: false }
];

// Spoken prompts translated by the team (needs native-speaker review).
// All other languages fall back to English spoken prompts.
window.DIHADI_PROMPTS = {
  en: {
    consentRead: "Save your records? Your work entries are saved on this server so employers can confirm them. Say yes to save, or no to try without saving.",
    consentListening: "Listening... say Yes or No.",
    consentUnclear: "Please say Yes to save your records, or No to keep saving off.",
    speakRetry: "I did not hear anything. Please say who you worked for, hours, and pay.",
    waitingTotal: (amt) => `Waiting to be paid: ${amt} rupees.`,
    scoreRead: (score) => `Your Dihadi score is ${score} out of 100.`,
    entryConfirm: (emp, hrs, amt) => `${emp}, ${hrs} hours, ${amt} rupees. Is this correct?`,
    confirmUnclear: "Please say Yes to save, or No if something is wrong.",
    confirmSectionEmployer: (val) => `Employer is ${val}. Is this correct?`,
    confirmSectionHours: (val) => `Hours is ${val}. Is this correct?`,
    confirmSectionAmount: (val) => `Amount is ${val} rupees. Is this correct?`,
    sectionUnclear: "Please say Yes if this is correct, or No to change it.",
    didNotCatchPrefix: "I did not catch that.",
    askMissingEmployer: "Who is the employer?",
    askMissingHours: "How many hours did you work?",
    askMissingAmount: "How much is the pay in rupees?",
    askUserName: "What is your name?",
    confirmUserName: (name) => `Your name is ${name}. Is this correct?`,
    nameUnclear: "Please say Yes if that is your name, or No to say it again.",
    fillEmpty: "Please fill the empty boxes.",
    saved: "Saved.",
    employerConfirm: (amt, workerName = "Ramesh") =>
      `${workerName} says you owe him ${amt} rupees for today. Confirm?`,
    employerUnclear: "Please say Yes to confirm, or No to dispute.",
    unclearTap: "Could not hear clearly. Please tap Yes or No.",
    errPermission: "Microphone permission was denied. Please allow the mic in your browser or type below.",
    errNoMic: "No microphone was found, or another app is using it. Please type below.",
    errNoSpeech: "No speech was heard. Tap Speak and talk clearly, or type below.",
    errUnsupported: "Voice input is not supported in this browser. Use Chrome or Edge, or type below.",
    errInsecure: "Microphone needs http://localhost:3000 or HTTPS. Please type below.",
    errLangUnsupported: "Browser voice input does not support this language here. Try English, Hindi, Telugu, or Tamil, or type below.",
    errOffline: "You appear to be offline. Please check your connection.",
    errServer: "Speech service could not be reached. Please check your internet or type below.",
    voiceConsentSaved: "Saving turned on.",
    voiceConsentDeclined: "Saving stays off. You can still try the app."
  },
  hi: {
    consentRead: "क्या आप अपना काम यहाँ सेव करना चाहते हैं, ताकि मालिक उसे कन्फर्म कर सकें? सेव करने के लिए हाँ बोलें, या नहीं बोलें।",
    consentListening: "सुन रहे हैं... हाँ या नहीं बोलें।",
    consentUnclear: "सेव करने के लिए हाँ बोलें, या बंद रखने के लिए नहीं बोलें।",
    speakRetry: "कुछ सुनाई नहीं दिया। कृपया बताएं किसके यहाँ, कितने घंटे और कितने रुपये का काम किया।",
    waitingTotal: (amt) => `बाकी भुगतान ${amt} रुपये हैं।`,
    scoreRead: (score) => `आपका दिहाड़ी स्कोर 100 में से ${score} है।`,
    entryConfirm: (emp, hrs, amt) => `${emp}, ${hrs} घंटे, ${amt} रुपये। क्या यह सही है?`,
    confirmUnclear: "सेव करने के लिए हाँ बोलें, या बदलने के लिए नहीं बोलें।",
    confirmSectionEmployer: (val) => `मालिक का नाम ${val} है। क्या यह सही है?`,
    confirmSectionHours: (val) => `घंटे ${val} हैं। क्या यह सही है?`,
    confirmSectionAmount: (val) => `रकम ${val} रुपये है। क्या यह सही है?`,
    sectionUnclear: "अगर यह सही है तो हाँ बोलें, या बदलने के लिए नहीं बोलें।",
    didNotCatchPrefix: "समझ नहीं आया।",
    askMissingEmployer: "मालिक का नाम क्या है?",
    askMissingHours: "आपने कितने घंटे काम किया?",
    askMissingAmount: "कितने रुपये मिलने हैं?",
    askUserName: "आपका नाम क्या है?",
    confirmUserName: (name) => `आपका नाम ${name} है। क्या यह सही है?`,
    nameUnclear: "अगर आपका नाम सही है तो हाँ बोलें, या बदलने के लिए नहीं बोलें।",
    fillEmpty: "कृपया खाली बॉक्स भरें।",
    saved: "सेव हो गया।",
    employerConfirm: (amt, workerName = "रमेश") =>
      `${workerName} का कहना है कि आज के ${amt} रुपये बाकी हैं। क्या यह सही है?`,
    employerUnclear: "पक्का करने के लिए हाँ बोलें, या गलत बताने के लिए नहीं बोलें।",
    unclearTap: "साफ़ सुनाई नहीं दिया। कृपया बटन दबाएँ।",
    errPermission: "माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया नीचे टाइप करें।",
    errNoMic: "माइक्रोफ़ोन नहीं मिला। कृपया नीचे टाइप करें।",
    errNoSpeech: "आवाज़ सुनाई नहीं दी। फिर से बोलें या नीचे टाइप करें।",
    errUnsupported: "इस ब्राउज़र में बोलकर लिखना उपलब्ध नहीं है। कृपया नीचे टाइप करें।",
    errInsecure: "माइक्रोफ़ोन के लिए localhost या HTTPS ज़रूरी है। कृपया नीचे टाइप करें।",
    errLangUnsupported: "इस भाषा के लिए ब्राउज़र में बोलकर लिखना उपलब्ध नहीं है। कृपया नीचे टाइप करें।",
    errOffline: "इंटरनेट कनेक्शन नहीं है।",
    errServer: "स्पीच सेवा से संपर्क नहीं हो पाया। कृपया नीचे टाइप करें।",
    voiceConsentSaved: "सेव करना चालू हो गया।",
    voiceConsentDeclined: "सेव बंद है। आप फिर भी ऐप देख सकते हैं।"
  },
  te: {
    consentRead: "మీ పని రికార్డులను ఈ సర్వర్‌లో సేవ్ చేయాలా? యజమానులు వీటిని నిర్ధారించగలరు. సేవ్ చేయడానికి అవును అనండి, వద్దంటే కాదు అనండి.",
    consentListening: "వింటున్నాము... అవును లేదా కాదు అనండి.",
    consentUnclear: "సేవ్ చేయడానికి అవును అనండి, లేదా వద్దంటే కాదు అనండి.",
    speakRetry: "ఏమీ వినిపించలేదు. ఎవరి దగ్గర, ఎన్ని గంటలు, ఎంత డబ్బుకు పని చేశారో చెప్పండి.",
    waitingTotal: (amt) => `రావాల్సిన మొత్తం ${amt} రూపాయలు.`,
    scoreRead: (score) => `మీ దిహాడీ స్కోరు వందకు ${score}.`,
    entryConfirm: (emp, hrs, amt) => `${emp}, ${hrs} గంటలు, ${amt} రూపాయలు. ఇది సరైనదేనా?`,
    confirmUnclear: "సేవ్ చేయడానికి అవును అనండి, మార్చాలంటే కాదు అనండి.",
    confirmSectionEmployer: (val) => `యజమాని పేరు ${val}. ఇది సరైనదేనా?`,
    confirmSectionHours: (val) => `గంటలు ${val}. ఇది సరైనదేనా?`,
    confirmSectionAmount: (val) => `మొత్తం ${val} రూపాయలు. ఇది సరైనదేనా?`,
    sectionUnclear: "సరైనదైతే అవును అనండి, మార్చాలంటే కాదు అనండి.",
    didNotCatchPrefix: "సరిగ్గా అర్థం కాలేదు.",
    askMissingEmployer: "యజమాని పేరు ఏమిటి?",
    askMissingHours: "మీరు ఎన్ని గంటలు పని చేశారు?",
    askMissingAmount: "ఎంత డబ్బు రావాలి?",
    askUserName: "మీ పేరు ఏమిటి?",
    confirmUserName: (name) => `మీ పేరు ${name}. ఇది సరైనదేనా?`,
    nameUnclear: "సరైనదైతే అవును అనండి, మార్చాలంటే కాదు అనండి.",
    fillEmpty: "దయచేసి ఖాళీగా ఉన్న బాక్సులను నింపండి.",
    saved: "సేవ్ చేయబడింది.",
    employerConfirm: (amt, workerName = "రమేష్") =>
      `ఈ రోజుకు మీరు ${amt} రూపాయలు ఇవ్వాలని ${workerName} చెప్పారు. నిర్ధారిస్తారా?`,
    employerUnclear: "నిర్ధారించడానికి అవును అనండి, లేదా కాదు అనండి.",
    unclearTap: "స్పష్టంగా వినిపించలేదు. దయచేసి బటన్ నొక్కండి.",
    errPermission: "మైక్రోఫోన్ అనుమతి లేదు. దయచేసి క్రింద టైప్ చేయండి.",
    errNoMic: "మైక్రోఫోన్ కనబడలేదు. దయచేసి క్రింద టైప్ చేయండి.",
    errNoSpeech: "మాట వినిపించలేదు. మళ్లీ ప్రయత్నించండి లేదా టైప్ చేయండి.",
    errUnsupported: "ఈ బ్రౌజర్‌లో వాయిస్ పనిచేయదు. దయచేసి టైప్ చేయండి.",
    errInsecure: "మైక్రోఫోన్ కోసం localhost లేదా HTTPS అవసరం.",
    errLangUnsupported: "ఈ భాషకు వాయిస్ ఇన్‌పుట్ అందుబాటులో లేదు.",
    errOffline: "నెట్‌వర్క్ కనెక్షన్ లేదు.",
    errServer: "స్పీచ్ సర్వీస్‌కు కనెక్ట్ కాలేదు. దయచేసి టైప్ చేయండి.",
    voiceConsentSaved: "సేవ్ చేయడం ఆన్ చేయబడింది.",
    voiceConsentDeclined: "సేవ్ ఆఫ్‌లో ఉంది."
  },
  ta: {
    consentRead: "உங்கள் வேலைப் பதிவுகளை இந்தச் சர்வரில் சேமிக்கலாமா? முதலாளிகள் உறுதிப்படுத்த இது உதவும். சேமிக்க ஆம் எனச் சொல்லுங்கள், வேண்டாம் எனில் இல்லை எனச் சொல்லுங்கள்.",
    consentListening: "கேட்கிறது... ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.",
    consentUnclear: "சேமிக்க ஆம் என்று சொல்லுங்கள், அல்லது இல்லை என்று சொல்லுங்கள்.",
    speakRetry: "ஒன்றும் கேட்கவில்லை. யாரிடம், எத்தனை மணி நேரம், எவ்வளவு சம்பளத்திற்கு வேலை செய்தீர்கள் என்று சொல்லுங்கள்.",
    waitingTotal: (amt) => `வரவேண்டிய தொகை ${amt} ரூபாய்.`,
    scoreRead: (score) => `உங்கள் திஹாடி மதிப்பெண் நூறுக்கு ${score}.`,
    entryConfirm: (emp, hrs, amt) => `${emp}, ${hrs} மணி நேரம், ${amt} ரூபாய். இது சரியா?`,
    confirmUnclear: "சேமிக்க ஆம் எனச் சொல்லுங்கள், மாற்ற வேண்டும் என்றால் இல்லை எனச் சொல்லுங்கள்.",
    confirmSectionEmployer: (val) => `முதலாளி பெயர் ${val}. இது சரியா?`,
    confirmSectionHours: (val) => `மணி நேரம் ${val}. இது சரியா?`,
    confirmSectionAmount: (val) => `சம்பளம் ${val} ரூபாய். இது சரியா?`,
    sectionUnclear: "சரியானால் ஆம் சொல்லுங்கள், மாற்ற வேண்டும் என்றால் இல்லை சொல்லுங்கள்.",
    didNotCatchPrefix: "புரியவில்லை.",
    askMissingEmployer: "முதலாளி பெயர் என்ன?",
    askMissingHours: "நீங்கள் எத்தனை மணி நேரம் வேலை செய்தீர்கள்?",
    askMissingAmount: "எவ்வளவு ரூபாய் சம்பளம்?",
    askUserName: "உங்கள் பெயர் என்ன?",
    confirmUserName: (name) => `உங்கள் பெயர் ${name}. இது சரியா?`,
    nameUnclear: "சரியானால் ஆம் சொல்லுங்கள், மாற்ற வேண்டும் என்றால் இல்லை சொல்லுங்கள்.",
    fillEmpty: "காலியான இடங்களை நிரப்பவும்.",
    saved: "சேமிக்கப்பட்டது.",
    employerConfirm: (amt, workerName = "ரமேஷ்") =>
      `இன்று ${amt} ரூபாய் தர வேண்டும் என்று ${workerName} சொல்கிறார். உறுதிப்படுத்துகிறீர்களா?`,
    employerUnclear: "உறுதிப்படுத்த ஆம் சொல்லுங்கள், அல்லது இல்லை சொல்லுங்கள்.",
    unclearTap: "தெளிவாகக் கேட்கவில்லை. தயவுசெய்து தட்டவும்.",
    errPermission: "மைக்ரோஃபோன் அனுமதி இல்லை. கீழே தட்டச்சு செய்யவும்.",
    errNoMic: "மைக்ரோஃபோன் கிடைக்கவில்லை. கீழே தட்டச்சு செய்யவும்.",
    errNoSpeech: "குரல் கேட்கவில்லை. மீண்டும் பேசவும் அல்லது தட்டச்சு செய்யவும்.",
    errUnsupported: "இந்த உலாவியில் குரல் உள்ளீடு இல்லை. கீழே தட்டச்சு செய்யவும்.",
    errInsecure: "மைக்ரோஃபோனுக்கு localhost அல்லது HTTPS தேவை.",
    errLangUnsupported: "இந்த மொழிக்கு குரல் உள்ளீடு கிடைக்கவில்லை.",
    errOffline: "இணைய இணைப்பு இல்லை.",
    errServer: "பேச்சு சேவையைத் தொடர்பு கொள்ள முடியவில்லை. கீழே தட்டச்சு செய்யவும்.",
    voiceConsentSaved: "சேமிப்பு இயக்கப்பட்டது.",
    voiceConsentDeclined: "சேமிப்பு நிறுத்தப்பட்டுள்ளது."
  },
  bn: {
    consentRead: "আপনার কাজের হিসাব কি এই সার্ভারে সেভ করবেন? মালিকরা এটি নিশ্চিত করতে পারবেন। সেভ করতে হ্যাঁ বলুন, না চাইলে না বলুন।",
    consentListening: "শুনছি... হ্যাঁ বা না বলুন।",
    consentUnclear: "সেভ করতে হ্যাঁ বলুন, অথবা বন্ধ রাখতে না বলুন।",
    speakRetry: "কিছু শোনা যায়নি। কার কাছে, কত ঘণ্টা এবং কত টাকার কাজ করেছেন বলুন।",
    waitingTotal: (amt) => `বাকি পাওনা ${amt} টাকা।`,
    scoreRead: (score) => `আপনার দিহাদি স্কোর একশোর মধ্যে ${score}।`,
    entryConfirm: (emp, hrs, amt) => `${emp}, ${hrs} ঘণ্টা, ${amt} টাকা। এটি কি ঠিক আছে?`,
    confirmUnclear: "সেভ করতে হ্যাঁ বলুন, বদলাতে চাইলে না বলুন।",
    confirmSectionEmployer: (val) => `মালিকের নাম ${val}। এটি কি ঠিক?`,
    confirmSectionHours: (val) => `ঘণ্টা ${val}। এটি কি ঠিক?`,
    confirmSectionAmount: (val) => `টাকা ${val}। এটি কি ঠিক?`,
    sectionUnclear: "ঠিক থাকলে হ্যাঁ বলুন, বদলাতে চাইলে না বলুন।",
    didNotCatchPrefix: "বুঝতে পারিনি।",
    askMissingEmployer: "মালিকের নাম কী?",
    askMissingHours: "আপনি কত ঘণ্টা কাজ করেছেন?",
    askMissingAmount: "কত টাকা পাবেন?",
    askUserName: "আপনার নাম কী?",
    confirmUserName: (name) => `আপনার নাম ${name}। এটি কি ঠিক?`,
    nameUnclear: "ঠিক থাকলে হ্যাঁ বলুন, বদলাতে চাইলে না বলুন।",
    fillEmpty: "অনুগ্রহ করে খালি ঘরগুলো পূরণ করুন।",
    saved: "সেভ হয়েছে।",
    employerConfirm: (amt, workerName = "রমেশ") =>
      `${workerName} বলছেন আজকের ${amt} টাকা পাওনা আছে। নিশ্চিত করবেন?`,
    employerUnclear: "নিশ্চিত করতে হ্যাঁ বলুন, অথবা না বলুন।",
    unclearTap: "স্পষ্ট শোনা যায়নি। অনুগ্রহ করে বোতামে চাপ দিন।",
    errPermission: "মাইক্রোফোনের অনুমতি নেই। অনুগ্রহ করে নিচে টাইপ করুন।",
    errNoMic: "মাইক্রোফোন পাওয়া যায়নি। অনুগ্রহ করে নিচে টাইপ করুন।",
    errNoSpeech: "কোনো কথা শোনা যায়নি। আবার বলুন বা নিচে টাইপ করুন।",
    errUnsupported: "এই ব্রাউজারে ভয়েস সুবিধা নেই। অনুগ্রহ করে নিচে টাইপ করুন।",
    errInsecure: "মাইক্রোফোনের জন্য localhost বা HTTPS প্রয়োজন।",
    errLangUnsupported: "এই ভাষায় ভয়েস ইনপুট সমর্থিত নয়।",
    errOffline: "ইন্টারনেট সংযোগ নেই।",
    errServer: "স্পিচ সার্ভারে সংযোগ করা যায়নি। অনুগ্রহ করে নিচে টাইপ করুন।",
    voiceConsentSaved: "সেভ চালু হয়েছে।",
    voiceConsentDeclined: "সেভ বন্ধ আছে।"
  },
  mr: {
    consentRead: "तुमच्या कामाची नोंद या सर्व्हरवर सेव्ह करायची का? मालक ती पक्की करू शकतात. सेव्ह करण्यासाठी हो बोला, नको असल्यास नाही बोला.",
    consentListening: "ऐकत आहे... हो किंवा नाही बोला.",
    consentUnclear: "सेव्ह करण्यासाठी हो बोला, किंवा बंद ठेवण्यासाठी नाही बोला.",
    speakRetry: "काही ऐकू आले नाही. कोणाकडे, किती तास आणि किती रुपयांचे काम केले ते सांगा.",
    waitingTotal: (amt) => `बाकी रक्कम ${amt} रुपये आहे.`,
    scoreRead: (score) => `तुमचा दिहाडी स्कोअर शंभरपैकी ${score} आहे.`,
    entryConfirm: (emp, hrs, amt) => `${emp}, ${hrs} तास, ${amt} रुपये. हे बरोबर आहे का?`,
    confirmUnclear: "सेव्ह करण्यासाठी हो बोला, बदलायचे असल्यास नाही बोला.",
    confirmSectionEmployer: (val) => `मालकाचे नाव ${val} आहे. हे बरोबर आहे का?`,
    confirmSectionHours: (val) => `तास ${val} आहेत. हे बरोबर आहे का?`,
    confirmSectionAmount: (val) => `रक्कम ${val} रुपये आहे. हे बरोबर आहे का?`,
    sectionUnclear: "बरोबर असल्यास हो बोला, बदलायचे असल्यास नाही बोला.",
    didNotCatchPrefix: "नीट समजले नाही.",
    askMissingEmployer: "मालकाचे नाव काय आहे?",
    askMissingHours: "तुम्ही किती तास काम केले?",
    askMissingAmount: "किती रुपये मिळणार आहेत?",
    askUserName: "तुमचे नाव काय आहे?",
    confirmUserName: (name) => `तुमचे नाव ${name} आहे. हे बरोबर आहे का?`,
    nameUnclear: "बरोबर असल्यास हो बोला, बदलायचे असल्यास नाही बोला.",
    fillEmpty: "कृपया रिकामे रकाने भरा.",
    saved: "सेव्ह झाले.",
    employerConfirm: (amt, workerName = "रमेश") =>
      `${workerName} म्हणतात आजचे ${amt} रुपये देणे बाकी आहे. पक्के करायचे का?`,
    employerUnclear: "पक्के करण्यासाठी हो बोला, किंवा नाही बोला.",
    unclearTap: "नीट ऐकू आले नाही. कृपया बटण दाबा.",
    errPermission: "मायक्रोफोनची परवानगी नाही. कृपया खाली टाइप करा.",
    errNoMic: "मायक्रोफोन सापडला नाही. कृपया खाली टाइप करा.",
    errNoSpeech: "आवाज ऐकू आला नाही. पुन्हा बोला किंवा खाली टाइप करा.",
    errUnsupported: "या ब्राउझरमध्ये आवाज ओळख उपलब्ध नाही. कृपया खाली टाइप करा.",
    errInsecure: "मायक्रोफोनसाठी localhost किंवा HTTPS आवश्यक आहे.",
    errLangUnsupported: "या भाषेसाठी व्हॉइस इनपुट उपलब्ध नाही.",
    errOffline: "इंटरनेट कनेक्शन नाही.",
    errServer: "स्पीच सेवेशी संपर्क होऊ शकला नाही. कृपया खाली टाइप करा.",
    voiceConsentSaved: "सेव्ह सुरू झाले.",
    voiceConsentDeclined: "सेव्ह बंद आहे."
  }
};

window.DIHADI_YES_NO = (() => {
  const noWords = [
    // English
    "no", "nope", "wrong", "incorrect", "cancel", "false", "nah", "not",
    // Hindi
    "nahi", "nahin", "na", "galat", "mat", "नहीं", "नही", "ना", "गलत",
    // Telugu
    "ledu", "kadhu", "kadu", "tappu", "వద్దు", "కాదు", "లేదు", "తప్పు",
    // Tamil
    "illai", "illa", "vendam", "thappu", "இல்லை", "வேண்டாம்", "தப்பு",
    // Bengali
    "naa", "noy", "bhul", "না", "নয়", "ভুল",
    // Marathi
    "nako", "chuk", "नाही", "नको", "चूक"
  ];

  const yesWords = [
    // English
    "yes", "yeah", "yep", "correct", "ok", "okay", "right", "true", "confirm", "save", "sure",
    // Hindi
    "haan", "han", "ha", "sahi", "theek", "thik", "ji", "achha", "हाँ", "हां", "सही", "ठीक", "जी", "अच्छा", "ओके",
    // Telugu
    "avunu", "avnu", "sare", "sari", "అవును", "అవునండి", "సరే", "సరేనండి", "సరి",
    // Tamil
    "aam", "aamam", "seri", "ஆமா", "ஆம்", "ஆமாம்", "சரி", "சரிங்க",
    // Bengali
    "hya", "thikai", "হ্যাঁ", "হ্যা", "ঠিক",
    // Marathi
    "ho", "hoy", "barobar", "हो", "होय", "बरोबर"
  ];

  function matchesWholeWord(text, words) {
    const cleaned = String(text || "").trim().toLowerCase();
    if (!cleaned) return false;
    for (const w of words) {
      const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(?:^|[\\s,.;:!?'"()\\-])${escaped}(?=$|[\\s,.;:!?'"()\\-])`, "iu");
      if (re.test(cleaned)) {
        return true;
      }
    }
    return false;
  }

  return {
    detect(transcript) {
      if (matchesWholeWord(transcript, noWords)) return "no";
      if (matchesWholeWord(transcript, yesWords)) return "yes";
      return null;
    }
  };
})();
