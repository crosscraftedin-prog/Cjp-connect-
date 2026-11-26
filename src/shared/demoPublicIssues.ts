import type {
  AppLanguage,
  AttachmentRecord,
  CampaignRecord,
  ComplaintUpdateRecord,
  DepartmentFollowupRecord,
  OfficialResponseRecord,
  PublicComplaintDTO,
  SocialMediaPostRecord,
  WeeklyReportRecord,
} from './types.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_TS = Date.parse('2026-11-26T06:00:00Z');

const daysAgo = (d: number): number => BASE_TS - d * DAY_MS;

/**
 * Showcase / Preview Public Issues Dataset.
 * Strictly follows CJP Janata Helpdesk privacy & accountability charter:
 * - Zero citizen PII (no mobile numbers, emails, Aadhaar, or door addresses)
 * - Zero fabricated government social handles or phone numbers
 * - Strict separation between Stages A, B, C, D, and E
 */
export const DEMO_PUBLIC_COMPLAINTS: PublicComplaintDTO[] = [
  {
    complaintId: 'CJP-JH-2026-100101',
    title: 'కొంపల్లి వార్డు 8 ప్రధాన రోడ్డులో తాగునీటి పైప్‌లైన్ లీకేజీ & 4 రోజులుగా నీటి సరఫరా అంతరాయం',
    titleEn: 'Drinking Water Pipeline Leak & 4-Day Supply Disruption on Kompally Ward 8 Main Road',
    titleHi: 'कोमपल्ली वार्ड 8 मुख्य सड़क पर पेयजल पाइपलाइन रिसाव और 4 दिनों से जल आपूर्ति बाधित',
    categoryId: 'civic_infrastructure',
    subcategoryId: 'water_supply',
    publicDescription:
      'కొంపల్లి ప్రధాన రహదారి పక్కన ఉన్న ప్రధాన తాగునీటి పైప్‌లైన్ పగిలి గత 4 రోజులుగా వేలాది లీటర్ల నీరు వృథా అవుతోంది. సమీపంలోని 350కు పైగా కుటుంబాలకు తాగునీటి సరఫరా నిలిచిపోయింది. తక్షణమే పైప్‌లైన్ మరమ్మతు చేసి సురక్షిత తాగునీటిని పునరుద్ధరించాలని కోరుతున్నాము.',
    publicDescriptionEn:
      'A major drinking water pipeline along Kompally Main Road burst four days ago, wasting thousands of litres of water while cutting off potable water supply to over 350 nearby households. Residents request immediate valve repair and restoration of safe water supply.',
    publicDescriptionHi:
      'कोमपल्ली मुख्य सड़क के किनारे मुख्य पेयजल पाइपलाइन फटने से पिछले 4 दिनों से हजारों लीटर पानी बर्बाद हो रहा है और 350 से अधिक परिवारों की पेयजल आपूर्ति बंद है। तत्काल मरम्मत और सुरक्षित जलापूर्ति बहाल करने का अनुरोध किया गया है।',
    state: 'Telangana',
    district: 'Medchal-Malkajgiri',
    mandal: 'Quthbullapur',
    villageLocality: 'Kompally Ward 8',
    urgency: 'critical',
    status: 'resolved_with_evidence',
    officialGovDepartment: 'HMWSSB / Municipal Water Works Department',
    officialGovTrackRef: 'HMWSSB-2026-88412',
    verifiedAt: daysAgo(9),
    raisedWithAuthoritiesAt: daysAgo(8),
    representationSubmittedAt: daysAgo(8),
    authorityAcknowledgedAt: daysAgo(6),
    authorityActionReportedAt: daysAgo(3),
    latestPublicUpdate:
      'పైప్‌లైన్ మరమ్మతు పూర్తయి వార్డు 8లో తాగునీటి సరఫరా పునరుద్ధరించబడిందని స్థానిక CJP బృందం ఫోటో ఆధారాలతో స్వతంత్రంగా ధృవీకరించింది.',
    latestPublicUpdateEn:
      'Local CJP verification team independently confirmed with on-site photos that the pipeline repair is complete and Ward 8 drinking water supply is restored.',
    latestPublicUpdateHi:
      'स्थानीय CJP सत्यापन टीम ने फ़ोटो साक्ष्य के साथ स्वतंत्र रूप से पुष्टि की कि पाइपलाइन मरम्मत पूरी हो गई है और वार्ड 8 में जलापूर्ति बहाल हो गई है।',
    resolutionSummary:
      'HMWSSB ఇంజనీరింగ్ బృందం దెబ్బతిన్న 200mm వాల్వ్‌ను మార్చింది. 2026-11-23న క్షేత్రస్థాయి పరిశీలనలో సాధారణ తాగునీటి సరఫరా పునరుద్ధరణ స్వతంత్రంగా ధృవీకరించబడింది.',
    resolutionSummaryEn:
      'HMWSSB engineering crew replaced the damaged 200mm main valve. On-site inspection on 2026-11-23 independently verified full restoration of normal drinking water pressure across Ward 8.',
    resolutionSummaryHi:
      'HMWSSB इंजीनियरिंग टीम ने क्षतिग्रस्त 200mm मुख्य वाल्व बदल दिया। 2026-11-23 को स्थल निरीक्षण में सामान्य पेयजल आपूर्ति की बहाली स्वतंत्र रूप से सत्यापित हुई।',
    publishedByUid: 'preview_moderator',
    submittedAt: daysAgo(10),
    publishedAt: daysAgo(9),
    updatedAt: daysAgo(2),
  },
  {
    complaintId: 'CJP-JH-2026-100102',
    title: 'గుంటూరు లక్ష్మీపురం ప్రధాన రోడ్డుపై ప్రమాదకరమైన గుంతలు & తెరిచి ఉన్న డ్రైనేజీ మ్యాన్‌హోల్స్',
    titleEn: 'Dangerous Road Potholes & Uncovered Drainage Manholes on Guntur Lakshmipuram Main Road',
    titleHi: 'गुंटूर लक्ष्मीपुरम मुख्य सड़क पर खतरनाक गड्ढे और खुले ड्रेनेज मैनहोल',
    categoryId: 'civic_infrastructure',
    subcategoryId: 'dangerous_potholes',
    publicDescription:
      'లక్ష్మీపురం రింగ్ రోడ్డు నుండి ప్రభుత్వ పాఠశాల వరకు రోడ్డు పూర్తిగా దెబ్బతిని లోతైన గుంతలు ఏర్పడ్డాయి. రెండు మ్యాన్‌హోల్స్‌పై మూతలు లేకపోవడంతో రాత్రి వేళ ద్విచక్ర వాహనదారులు, పాఠశాల విద్యార్థులు ప్రమాదాలకు గురవుతున్నారు.',
    publicDescriptionEn:
      'The stretch from Lakshmipuram Ring Road to the Government School has deteriorated with deep potholes and two uncovered stormwater manholes, posing severe accident risks to schoolchildren and two-wheeler commuters at night.',
    publicDescriptionHi:
      'लक्ष्मीपुरम रिंग रोड से सरकारी स्कूल तक सड़क गहरे गड्ढों से क्षतिग्रस्त हो चुकी है और दो खुले मैनहोल के कारण रात में दोपहिया चालकों व स्कूली छात्रों को गंभीर दुर्घटना का खतरा है।',
    state: 'Andhra Pradesh',
    district: 'Guntur',
    mandal: 'Guntur Municipal Corporation',
    villageLocality: 'Lakshmipuram Ward 5',
    urgency: 'high',
    status: 'action_reported_by_authority',
    officialGovDepartment: 'Guntur Municipal Corporation — Engineering Wing',
    officialGovTrackRef: 'GMC-ENG-2026-4109',
    verifiedAt: daysAgo(7),
    raisedWithAuthoritiesAt: daysAgo(6),
    representationSubmittedAt: daysAgo(6),
    authorityAcknowledgedAt: daysAgo(4),
    authorityActionReportedAt: daysAgo(1),
    latestPublicUpdate:
      'మున్సిపల్ ఇంజనీరింగ్ విభాగం మ్యాన్‌హోల్ కవర్లు ఏర్పాటు చేసి రోడ్డు ప్యాచ్ వర్క్ ప్రారంభించినట్లు నివేదించింది. స్వతంత్ర క్షేత్ర పరిశీలన పెండింగ్‌లో ఉంది.',
    latestPublicUpdateEn:
      'Municipal Engineering Wing reported installing reinforced manhole covers and starting road patch repairs. Independent field verification is pending.',
    latestPublicUpdateHi:
      'नगर निगम इंजीनियरिंग विंग ने मैनहोल कवर लगाने और सड़क मरम्मत शुरू करने की सूचना दी है। स्वतंत्र स्थल सत्यापन अभी लंबित है।',
    publishedByUid: 'preview_moderator',
    submittedAt: daysAgo(8),
    publishedAt: daysAgo(7),
    updatedAt: daysAgo(1),
  },
  {
    complaintId: 'CJP-JH-2026-100103',
    title: 'పోస్ట్-మెట్రిక్ స్కాలర్‌షిప్ & ఫీజు రీయింబర్స్‌మెంట్ 9 నెలలుగా పెండింగ్ – 180 మంది విద్యార్థుల ఇబ్బందులు',
    titleEn: 'Post-Matric Scholarship & Fee Reimbursement Pending for 9 Months — 180 Students Affected',
    titleHi: 'पोस्ट-मैट्रिक छात्रवृत्ति और शुल्क प्रतिपूर्ति 9 महीने से लंबित — 180 छात्र प्रभावित',
    categoryId: 'education_students',
    subcategoryId: 'scholarship_delays',
    publicDescription:
      'అంబర్‌పేట్ మరియు ముషీరాబాద్ ప్రాంతాల్లోని డిగ్రీ, ఇంజనీరింగ్ కళాశాలల్లో చదువుతున్న 180 మందికి పైగా అర్హులైన విద్యార్థులకు 2025-26 విద్యా సంవత్సరం స్కాలర్‌షిప్ మరియు ఫీజు రీయింబర్స్‌మెంట్ ఇంకా విడుదల కాలేదు. పరీక్షల హాల్ టికెట్లు నిలిపివేస్తామని కళాశాలలు హెచ్చరిస్తున్నాయి.',
    publicDescriptionEn:
      'Over 180 eligible degree and engineering students across Amberpet and Musheerabad colleges have not received their 2025–26 post-matric scholarship and fee reimbursement for nine months, with colleges warning of exam hall ticket holds.',
    publicDescriptionHi:
      'अंबरपेट और मुशीराबाद के डिग्री व इंजीनियरिंग कॉलेजों के 180 से अधिक पात्र छात्रों की 2025–26 छात्रवृत्ति और शुल्क प्रतिपूर्ति 9 महीने से जारी नहीं हुई है, जिससे परीक्षा प्रवेश पत्र रुकने का खतरा है।',
    state: 'Telangana',
    district: 'Hyderabad',
    mandal: 'Amberpet',
    villageLocality: 'Amberpet & Vidyanagar',
    urgency: 'high',
    status: 'representation_submitted',
    officialGovDepartment: 'Social, BC & Tribal Welfare Scholarship Wing',
    officialGovTrackRef: 'TS-WELF-2026-19204',
    verifiedAt: daysAgo(6),
    raisedWithAuthoritiesAt: daysAgo(5),
    representationSubmittedAt: daysAgo(4),
    authorityAcknowledgedAt: daysAgo(2),
    latestPublicUpdate:
      'జిల్లా సంక్షేమ అధికారి కార్యాలయంలో అధికారిక వినతిపత్రం సమర్పించబడింది. బ్యాచ్ వెరిఫికేషన్ స్థితిపై అధికారిక స్పందన కోసం ఫాలో-అప్ కొనసాగుతోంది.',
    latestPublicUpdateEn:
      'Official representation submitted to the District Welfare Officer. Follow-up is underway for formal batch verification clearance.',
    latestPublicUpdateHi:
      'जिला कल्याण अधिकारी कार्यालय में आधिकारिक प्रतिवेदन प्रस्तुत किया गया है और बैच सत्यापन पर फॉलो-अप जारी है।',
    publishedByUid: 'preview_moderator',
    submittedAt: daysAgo(7),
    publishedAt: daysAgo(6),
    updatedAt: daysAgo(2),
  },
  {
    complaintId: 'CJP-JH-2026-100104',
    title: 'ప్రభుత్వ జిల్లా ఆసుపత్రిలో అవసరమైన మందుల కొరత & ఎక్స్-రే యంత్రం 3 వారాలుగా పనిచేయకపోవడం',
    titleEn: 'Essential Medicine Shortage & Non-Functional X-Ray Unit for 3 Weeks at Government Area Hospital',
    titleHi: 'सरकारी एरिया अस्पताल में आवश्यक दवाओं की कमी और 3 सप्ताह से बंद एक्स-रे मशीन',
    categoryId: 'healthcare_public_health',
    subcategoryId: 'medicine_shortages',
    publicDescription:
      'వరంగల్ పరిధిలోని ప్రభుత్వ ఏరియా ఆసుపత్రిలో మధుమేహం, రక్తపోటు మరియు పిల్లల అత్యవసర మందుల కొరత నెలకొంది. ఎక్స్-రే యంత్రం 3 వారాలుగా మరమ్మతులో ఉండటంతో పేద రోగులు ప్రైవేట్ డయాగ్నస్టిక్ కేంద్రాలకు వెళ్లాల్సి వస్తోంది.',
    publicDescriptionEn:
      'The Government Area Hospital in Hanamkonda (Warangal) is facing shortages of essential diabetes, blood pressure, and pediatric medicines, while the X-ray machine has remained out of service for three weeks, forcing low-income patients to pay for private diagnostics.',
    publicDescriptionHi:
      'हनमकोंडा (वारंगल) सरकारी एरिया अस्पताल में मधुमेह, रक्तचाप और बच्चों की आवश्यक दवाओं की कमी है तथा एक्स-रे मशीन 3 सप्ताह से खराब है, जिससे गरीब मरीजों को निजी जांच केंद्रों पर जाना पड़ रहा है।',
    state: 'Telangana',
    district: 'Warangal',
    mandal: 'Warangal Urban',
    villageLocality: 'Hanamkonda Area Hospital',
    urgency: 'critical',
    status: 'followup_in_progress',
    officialGovDepartment: 'Department of Health, Medical & Family Welfare (DMHO)',
    officialGovTrackRef: 'DMHO-WGL-2026-0734',
    verifiedAt: daysAgo(5),
    raisedWithAuthoritiesAt: daysAgo(5),
    representationSubmittedAt: daysAgo(4),
    authorityAcknowledgedAt: daysAgo(3),
    latestPublicUpdate:
      'జిల్లా వైద్య ఆరోగ్య అధికారి (DMHO) ఫిర్యాదును స్వీకరించి మందుల ఇండెంట్ మరియు ఎక్స్-రే టెక్నీషియన్ మరమ్మతుపై నివేదిక కోరారు.',
    latestPublicUpdateEn:
      'District Medical & Health Officer (DMHO) acknowledged the representation and sought an urgent report on medicine stock replenishment and X-ray technician dispatch.',
    latestPublicUpdateHi:
      'जिला चिकित्सा एवं स्वास्थ्य अधिकारी (DMHO) ने प्रतिवेदन स्वीकार कर दवा आपूर्ति और एक्स-रे मरम्मत पर तत्काल रिपोर्ट मांगी है।',
    publishedByUid: 'preview_moderator',
    submittedAt: daysAgo(6),
    publishedAt: daysAgo(5),
    updatedAt: daysAgo(1),
  },
  {
    complaintId: 'CJP-JH-2026-100105',
    title: 'రాష్ట్ర నియామక బోర్డు గ్రూప్-3 ఫలితాలు & ధృవపత్రాల పరిశీలన షెడ్యూల్ 6 నెలలుగా ఆలస్యం',
    titleEn: 'State Recruitment Board Group-3 Selection Results & Certificate Verification Delayed by 6 Months',
    titleHi: 'राज्य भर्ती बोर्ड ग्रुप-3 परिणाम और प्रमाणपत्र सत्यापन कार्यक्रम में 6 महीने की देरी',
    categoryId: 'youth_employment',
    subcategoryId: 'delayed_selection_results',
    publicDescription:
      'రాత పరీక్ష పూర్తయి ఆరు నెలలు గడిచినా తుది ఎంపిక జాబితా మరియు సర్టిఫికెట్ వెరిఫికేషన్ తేదీలు ప్రకటించలేదు. విజయవాడ మరియు పరిసర జిల్లాల నుండి వేలాది మంది నిరుద్యోగ యువత స్పష్టమైన కాలపట్టిక కోసం ఎదురుచూస్తున్నారు.',
    publicDescriptionEn:
      'Six months after the written examination concluded, the final selection merit list and certificate verification schedule have still not been announced. Thousands of job-seeking youth across Vijayawada and surrounding districts are awaiting a transparent timeline.',
    publicDescriptionHi:
      'लिखित परीक्षा समाप्त हुए छह महीने बीत जाने के बाद भी अंतिम चयन सूची और प्रमाणपत्र सत्यापन तिथियां घोषित नहीं हुई हैं। विजयवाड़ा और आसपास के जिलों के हजारों युवा स्पष्ट समय-सारणी की प्रतीक्षा कर रहे हैं।',
    state: 'Andhra Pradesh',
    district: 'NTR (Vijayawada)',
    mandal: 'Vijayawada Central',
    villageLocality: 'Governorpet & Suryaraopet',
    urgency: 'high',
    status: 'raised_with_authorities',
    officialGovDepartment: 'State Public Service Commission / Recruitment Board',
    verifiedAt: daysAgo(4),
    raisedWithAuthoritiesAt: daysAgo(3),
    latestPublicUpdate:
      'ధృవీకరించిన విద్యార్థి మరియు యువత విజ్ఞప్తిని CJP రాష్ట్ర బృందం నియామక బోర్డు కార్యదర్శి దృష్టికి బహిరంగంగా తీసుకెళ్లింది.',
    latestPublicUpdateEn:
      'CJP State team publicly raised the verified youth and candidate representation with the Secretary of the State Recruitment Board.',
    latestPublicUpdateHi:
      'CJP राज्य टीम ने सत्यापित युवा एवं अभ्यर्थी प्रतिवेदन को राज्य भर्ती बोर्ड के सचिव के समक्ष सार्वजनिक रूप से उठाया है।',
    publishedByUid: 'preview_moderator',
    submittedAt: daysAgo(5),
    publishedAt: daysAgo(4),
    updatedAt: daysAgo(3),
  },
  {
    complaintId: 'CJP-JH-2026-100106',
    title: 'వృద్ధాప్య & వితంతు పింఛన్ల దరఖాస్తులు 5 నెలలుగా మండల కార్యాలయంలో పెండింగ్',
    titleEn: 'Old-Age & Widow Pension Applications Pending for 5 Months at Mandal Office',
    titleHi: 'वृद्धावस्था और विधवा पेंशन आवेदन 5 महीने से मंडल कार्यालय में लंबित',
    categoryId: 'govt_public_services',
    subcategoryId: 'pension_delays',
    publicDescription:
      'కరీంనగర్ రూరల్ మండలంలోని మూడు గ్రామాల్లో అర్హులైన 42 మంది వృద్ధులు మరియు వితంతువుల పింఛను దరఖాస్తులు మీసేవ రసీదు ఉన్నప్పటికీ 5 నెలలుగా పరిశీలనలోనే ఉన్నాయి. తక్షణమే వెరిఫికేషన్ పూర్తి చేసి అర్హులకు పింఛన్లు మంజూరు చేయాలి.',
    publicDescriptionEn:
      'Social security pension applications of 42 eligible senior citizens and widows across three villages in Karimnagar Rural Mandal remain pending for five months despite valid MeeSeva receipts. Prompt field verification and sanction are requested.',
    publicDescriptionHi:
      'करीमनगर ग्रामीण मंडल के तीन गांवों में 42 पात्र वरिष्ठ नागरिकों और विधवाओं के पेंशन आवेदन मीसेवा रसीद होने के बावजूद 5 महीने से लंबित हैं। शीघ्र सत्यापन और स्वीकृति की मांग की गई है।',
    state: 'Telangana',
    district: 'Karimnagar',
    mandal: 'Karimnagar Rural',
    villageLocality: 'Chamanpally & Nagunur',
    urgency: 'medium',
    status: 'awaiting_official_response',
    officialGovDepartment: 'Revenue (Tahsildar) & Social Security Pension Office',
    officialGovTrackRef: 'KRM-MPDO-2026-552',
    verifiedAt: daysAgo(4),
    raisedWithAuthoritiesAt: daysAgo(3),
    representationSubmittedAt: daysAgo(2),
    latestPublicUpdate:
      'మండల పరిషత్ అభివృద్ధి అధికారి (MPDO) కార్యాలయంలో 42 అర్హుల జాబితాతో అధికారిక వినతిపత్రం సమర్పించబడింది. అధికారిక స్పందన కోసం వేచి ఉన్నాము.',
    latestPublicUpdateEn:
      'Official representation with the verified list of 42 applicants has been submitted to the Mandal Parishad Development Officer (MPDO). Awaiting official response.',
    latestPublicUpdateHi:
      '42 पात्र आवेदकों की सूची के साथ मंडल विकास अधिकारी (MPDO) कार्यालय में आधिकारिक प्रतिवेदन प्रस्तुत किया गया है। आधिकारिक प्रतिक्रिया की प्रतीक्षा है।',
    publishedByUid: 'preview_moderator',
    submittedAt: daysAgo(5),
    publishedAt: daysAgo(4),
    updatedAt: daysAgo(2),
  },
  {
    complaintId: 'CJP-JH-2026-100107',
    title: 'గాజువాక పారిశ్రామిక ప్రాంత సమీపంలో చెరువు కలుషితం & అక్రమ వ్యర్థాల డంపింగ్',
    titleEn: 'Lake Contamination & Illegal Industrial Waste Dumping Near Gajuwaka Industrial Belt',
    titleHi: 'गाजुवाका औद्योगिक क्षेत्र के पास झील प्रदूषण और अवैध कचरा डंपिंग',
    categoryId: 'consumer_environment',
    subcategoryId: 'water_contamination',
    publicDescription:
      'గాజువాక వార్డు 64 సమీపంలోని స్థానిక చెరువులో రాత్రి వేళల్లో శుద్ధి చేయని పారిశ్రామిక వ్యర్థాలను వదులుతుండటంతో భూగర్భ జలాలు కలుషితమవుతున్నాయి. దుర్వాసన మరియు చర్మ వ్యాధులతో స్థానిక నివాసితులు తీవ్ర ఇబ్బందులు పడుతున్నారు.',
    publicDescriptionEn:
      'Untreated industrial effluents are allegedly being dumped at night into the local lake near Gajuwaka Ward 64, contaminating nearby groundwater and causing foul odour and skin irritation among surrounding residents.',
    publicDescriptionHi:
      'गाजुवाका वार्ड 64 के पास स्थानीय झील में रात के समय अनुपचारित औद्योगिक कचरा डालने से भूजल प्रदूषित हो रहा है और निवासियों को दुर्गंध व त्वचा रोग की समस्या हो रही है।',
    state: 'Andhra Pradesh',
    district: 'Visakhapatnam',
    mandal: 'Gajuwaka',
    villageLocality: 'Ward 64 Auto Nagar Adjacent',
    urgency: 'critical',
    status: 'representation_submitted',
    officialGovDepartment: 'State Pollution Control Board & District Collectorate',
    officialGovTrackRef: 'APPCB-VSP-2026-3081',
    verifiedAt: daysAgo(3),
    raisedWithAuthoritiesAt: daysAgo(2),
    representationSubmittedAt: daysAgo(2),
    latestPublicUpdate:
      'రాష్ట్ర కాలుష్య నియంత్రణ మండలి ప్రాంతీయ అధికారికి నీటి నమూనా పరీక్ష మరియు తక్షణ తనిఖీ కోసం అధికారిక వినతిపత్రం సమర్పించబడింది.',
    latestPublicUpdateEn:
      'Formal representation submitted to the Regional Officer of the State Pollution Control Board requesting immediate water sampling and night inspection.',
    latestPublicUpdateHi:
      'राज्य प्रदूषण नियंत्रण बोर्ड के क्षेत्रीय अधिकारी को जल नमूना जांच और तत्काल निरीक्षण के लिए आधिकारिक प्रतिवेदन सौंपा गया है।',
    publishedByUid: 'preview_moderator',
    submittedAt: daysAgo(4),
    publishedAt: daysAgo(3),
    updatedAt: daysAgo(2),
  },
  {
    complaintId: 'CJP-JH-2026-100108',
    title: 'తిరుపతి చంద్రగిరి రూట్‌లో రాత్రి వేళ పనిచేయని వీధి దీపాలు & బస్ షెల్టర్ లోపం',
    titleEn: 'Non-Functional Streetlights & Missing Bus Shelter Along Tirupati Chandragiri Route',
    titleHi: 'तिरुपति चंद्रगिरी मार्ग पर खराब स्ट्रीट लाइट और बस शेल्टर की कमी',
    categoryId: 'civic_infrastructure',
    subcategoryId: 'broken_streetlights',
    publicDescription:
      'చంద్రగిరి బైపాస్ నుండి కళాశాల జంక్షన్ వరకు 2 కిలోమీటర్ల మేర 28 వీధి దీపాలు గత నెల రోజులుగా వెలగడం లేదు. సాయంత్రం వేళ కళాశాల విద్యార్థినులు, కార్మికులు చీకట్లో ప్రయాణించాల్సి వస్తోంది.',
    publicDescriptionEn:
      'Twenty-eight streetlights along a 2-kilometre stretch from Chandragiri Bypass to College Junction have been non-functional for over a month, leaving college students and daily workers commuting in complete darkness after dusk.',
    publicDescriptionHi:
      'चंद्रगिरी बाईपास से कॉलेज जंक्शन तक 2 किलोमीटर के मार्ग पर 28 स्ट्रीट लाइट एक महीने से बंद हैं, जिससे शाम के समय कॉलेज छात्राओं और श्रमिकों को अंधेरे में आवागमन करना पड़ रहा है।',
    state: 'Andhra Pradesh',
    district: 'Tirupati',
    mandal: 'Chandragiri',
    villageLocality: 'College Junction Road',
    urgency: 'medium',
    status: 'verified',
    officialGovDepartment: 'Municipal Corporation / Panchayat Electrical Wing',
    verifiedAt: daysAgo(1),
    latestPublicUpdate:
      'తిరుపతి జిల్లా CJP మోడరేషన్ బృందం సమస్యను క్షేత్రస్థాయిలో ధృవీకరించింది. సంబంధిత శాఖకు వినతిపత్రం సమర్పించేందుకు సిద్ధంగా ఉంది.',
    latestPublicUpdateEn:
      'Tirupati District CJP moderation team has verified the issue on-site and prepared a formal representation for the Municipal Electrical Wing.',
    latestPublicUpdateHi:
      'तिरुपति जिला CJP मॉडरेशन टीम ने स्थल पर समस्या का सत्यापन कर लिया है और संबंधित विद्युत विभाग को प्रतिवेदन सौंपने की तैयारी की है।',
    publishedByUid: 'preview_moderator',
    submittedAt: daysAgo(2),
    publishedAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

export const DEMO_PUBLIC_UPDATES: ComplaintUpdateRecord[] = [
  {
    id: 'demo_upd_0101_1',
    complaintId: 'CJP-JH-2026-100101',
    type: 'verification',
    fromStatus: 'under_review',
    toStatus: 'verified',
    message: 'కొంపల్లి వార్డు 8లో తాగునీటి పైప్‌లైన్ లీకేజీని CJP జిల్లా మోడరేటర్ ధృవీకరించి ప్రజా ట్రాకర్‌లో ప్రచురించారు.',
    messageEn: 'CJP District Moderator verified the drinking water pipeline leak in Kompally Ward 8 and published the PII-redacted record to the public tracker.',
    messageHi: 'CJP जिला मॉडरेटर ने कोमपल्ली वार्ड 8 में पेयजल पाइपलाइन रिसाव की पुष्टि कर सार्वजनिक ट्रैकर पर प्रकाशित किया।',
    isPublic: true,
    authorName: 'CJP District Moderation Desk',
    authorRole: 'district_leader',
    createdAt: daysAgo(9),
  },
  {
    id: 'demo_upd_0101_2',
    complaintId: 'CJP-JH-2026-100101',
    type: 'official_gov_filing',
    fromStatus: 'verified',
    toStatus: 'representation_submitted',
    message: 'HMWSSB కుత్బుల్లాపూర్ విభాగానికి అధికారిక వినతిపత్రం సమర్పించి ట్రాకింగ్ నంబరు పొందాము.',
    messageEn: 'Submitted formal representation to HMWSSB Quthbullapur Division and obtained official tracking reference HMWSSB-2026-88412.',
    messageHi: 'HMWSSB कुतबुल्लापुर प्रभाग को आधिकारिक प्रतिवेदन प्रस्तुत कर ट्रैकिंग संदर्भ संख्या प्राप्त की गई।',
    isPublic: true,
    officialDepartment: 'HMWSSB / Municipal Water Works Department',
    officialRefNumber: 'HMWSSB-2026-88412',
    authorName: 'Medchal-Malkajgiri CJP Coordinator',
    authorRole: 'district_leader',
    createdAt: daysAgo(8),
  },
  {
    id: 'demo_upd_0101_3',
    complaintId: 'CJP-JH-2026-100101',
    type: 'resolution',
    fromStatus: 'action_reported_by_authority',
    toStatus: 'resolved_with_evidence',
    message: 'పైప్‌లైన్ వాల్వ్ మార్పిడి తర్వాత వార్డు 8లో నీటి సరఫరా సాధారణ స్థితికి చేరుకున్నట్లు స్థానిక నివాసితులు మరియు ఫోటో ఆధారాలతో స్వతంత్రంగా ధృవీకరించబడింది.',
    messageEn: 'Following valve replacement, restoration of normal drinking water supply in Ward 8 was independently verified with residents and site photographs.',
    messageHi: 'वाल्व बदले जाने के बाद वार्ड 8 में सामान्य जलापूर्ति की बहाली स्थानीय निवासियों और फ़ोटो साक्ष्य के साथ स्वतंत्र रूप से सत्यापित हुई।',
    isPublic: true,
    officialDepartment: 'HMWSSB / Municipal Water Works Department',
    officialRefNumber: 'HMWSSB-2026-88412',
    authorName: 'CJP State Verification Panel',
    authorRole: 'state_leader',
    createdAt: daysAgo(2),
  },
  {
    id: 'demo_upd_0102_1',
    complaintId: 'CJP-JH-2026-100102',
    type: 'raised_publicly',
    fromStatus: 'verified',
    toStatus: 'raised_with_authorities',
    message: 'గుంటూరు లక్ష్మీపురం రోడ్డు గుంతలు & మ్యాన్‌హోల్ ప్రమాదంపై మున్సిపల్ ఇంజనీరింగ్ విభాగానికి వినతిపత్రం అందజేశాము.',
    messageEn: 'Submitted representation to Guntur Municipal Corporation Engineering Wing regarding road potholes and uncovered manholes in Lakshmipuram.',
    messageHi: 'लक्ष्मीपुरम में सड़क के गड्ढों और खुले मैनहोल के संबंध में गुंटूर नगर निगम इंजीनियरिंग विंग को प्रतिवेदन सौंपा गया।',
    isPublic: true,
    officialDepartment: 'Guntur Municipal Corporation — Engineering Wing',
    officialRefNumber: 'GMC-ENG-2026-4109',
    authorName: 'Guntur District CJP Coordinator',
    authorRole: 'district_leader',
    createdAt: daysAgo(6),
  },
  {
    id: 'demo_upd_0102_2',
    complaintId: 'CJP-JH-2026-100102',
    type: 'official_response',
    fromStatus: 'representation_submitted',
    toStatus: 'action_reported_by_authority',
    message: 'మ్యాన్‌హోల్ స్లాబులు అమర్చి ప్యాచ్ వర్క్ ప్రారంభించినట్లు GMC అసిస్టెంట్ ఇంజనీర్ తెలిపారు. స్వతంత్ర ధృవీకరణ అనంతరమే పరిష్కారంగా నమోదు చేస్తాము.',
    messageEn: 'GMC Assistant Engineer reported installing manhole slabs and starting patch repairs. Will be marked resolved only after independent site verification.',
    messageHi: 'GMC सहायक अभियंता ने मैनहोल स्लैब लगाने और मरम्मत कार्य शुरू करने की सूचना दी। स्वतंत्र सत्यापन के बाद ही समाधान दर्ज किया जाएगा।',
    isPublic: true,
    officialDepartment: 'Guntur Municipal Corporation — Engineering Wing',
    officialRefNumber: 'GMC-ENG-2026-4109',
    authorName: 'Guntur District CJP Coordinator',
    authorRole: 'district_leader',
    createdAt: daysAgo(1),
  },
  {
    id: 'demo_upd_0103_1',
    complaintId: 'CJP-JH-2026-100103',
    type: 'official_gov_filing',
    fromStatus: 'raised_with_authorities',
    toStatus: 'representation_submitted',
    message: '180 మంది విద్యార్థుల స్కాలర్‌షిప్ పెండింగ్ జాబితాతో జిల్లా సంక్షేమ అధికారి కార్యాలయంలో అధికారిక ప్రాతినిధ్యం సమర్పించాము.',
    messageEn: 'Filed official representation with the District Welfare Office attaching the consolidated list of 180 students awaiting post-matric scholarships.',
    messageHi: '180 छात्रों की लंबित छात्रवृत्ति सूची के साथ जिला कल्याण अधिकारी कार्यालय में आधिकारिक प्रतिवेदन दर्ज किया गया।',
    isPublic: true,
    officialDepartment: 'Social, BC & Tribal Welfare Scholarship Wing',
    officialRefNumber: 'TS-WELF-2026-19204',
    authorName: 'Hyderabad State Student Wing',
    authorRole: 'state_leader',
    createdAt: daysAgo(4),
  },
  {
    id: 'demo_upd_0104_1',
    complaintId: 'CJP-JH-2026-100104',
    type: 'official_response',
    fromStatus: 'representation_submitted',
    toStatus: 'followup_in_progress',
    message: 'వరంగల్ DMHO కార్యాలయం ఫిర్యాదును స్వీకరించి ఎమర్జెన్సీ మందుల సరఫరా & ఎక్స్-రే మరమ్మతుకు ఆదేశాలు జారీ చేసింది.',
    messageEn: 'Warangal DMHO office acknowledged the representation and issued orders for emergency medicine restocking and X-ray machine repair.',
    messageHi: 'वारंगल DMHO कार्यालय ने प्रतिवेदन स्वीकार कर आपातकालीन दवा आपूर्ति और एक्स-रे मशीन की मरम्मत के आदेश जारी किए।',
    isPublic: true,
    officialDepartment: 'Department of Health, Medical & Family Welfare (DMHO)',
    officialRefNumber: 'DMHO-WGL-2026-0734',
    authorName: 'Warangal District Coordinator',
    authorRole: 'district_leader',
    createdAt: daysAgo(3),
  },
];

export const DEMO_PUBLIC_FOLLOWUPS: DepartmentFollowupRecord[] = [
  {
    id: 'demo_dfu_0101',
    complaintId: 'CJP-JH-2026-100101',
    departmentName: 'HMWSSB / Municipal Water Works Department',
    officeName: 'Quthbullapur Division Sub-Office',
    officerDesignation: 'Deputy Executive Engineer (Water Works)',
    contactDate: '2026-11-18',
    contactMethod: 'official_letter',
    officialReferenceNumber: 'HMWSSB-2026-88412',
    representationDetails:
      'Submitted formal written representation with site photographs of the burst main pipeline at Kompally Ward 8 requesting urgent valve replacement.',
    responseReceived: 'Emergency repair crew dispatched on 2026-11-20; supply restored and independently verified on 2026-11-23.',
    isPublic: true,
    recordedByUid: 'preview_leader_ts',
    recordedByName: 'Medchal-Malkajgiri CJP Coordinator',
    recordedByRole: 'district_leader',
    zone: 'South Zone',
    state: 'Telangana',
    district: 'Medchal-Malkajgiri',
    createdAt: daysAgo(8),
  },
  {
    id: 'demo_dfu_0102',
    complaintId: 'CJP-JH-2026-100102',
    departmentName: 'Guntur Municipal Corporation — Engineering Wing',
    officeName: 'GMC Central Engineering Office',
    officerDesignation: 'Assistant Executive Engineer (Roads)',
    contactDate: '2026-11-20',
    contactMethod: 'in_person',
    officialReferenceNumber: 'GMC-ENG-2026-4109',
    representationDetails:
      'Met Engineering Wing in person with geotagged photos of two uncovered stormwater manholes and severe road craters near the school zone in Lakshmipuram.',
    responseReceived: 'Manhole covers installed; road patchwork reported underway (awaiting independent CJP site verification).',
    nextFollowUpDate: '2026-11-29',
    isPublic: true,
    recordedByUid: 'preview_leader_ap',
    recordedByName: 'Guntur District CJP Coordinator',
    recordedByRole: 'district_leader',
    zone: 'South Zone',
    state: 'Andhra Pradesh',
    district: 'Guntur',
    createdAt: daysAgo(6),
  },
  {
    id: 'demo_dfu_0103',
    complaintId: 'CJP-JH-2026-100103',
    departmentName: 'Social, BC & Tribal Welfare Scholarship Wing',
    officeName: 'Hyderabad District Welfare Office',
    officerDesignation: 'District Welfare Officer',
    contactDate: '2026-11-22',
    contactMethod: 'official_letter',
    officialReferenceNumber: 'TS-WELF-2026-19204',
    representationDetails:
      'Submitted consolidated grievance representation on behalf of 180 affected students facing exam hall ticket blocks due to 9-month post-matric scholarship disbursement delay.',
    responseReceived: 'Office acknowledged representation and requested college nodal biometric clearance list.',
    nextFollowUpDate: '2026-12-01',
    isPublic: true,
    recordedByUid: 'preview_leader_hyd',
    recordedByName: 'Hyderabad CJP State Coordinator',
    recordedByRole: 'state_leader',
    zone: 'South Zone',
    state: 'Telangana',
    district: 'Hyderabad',
    createdAt: daysAgo(4),
  },
  {
    id: 'demo_dfu_0104',
    complaintId: 'CJP-JH-2026-100104',
    departmentName: 'Department of Health, Medical & Family Welfare (DMHO)',
    officeName: 'DMHO Office, Hanamkonda',
    officerDesignation: 'District Medical & Health Officer',
    contactDate: '2026-11-22',
    contactMethod: 'govt_portal',
    officialReferenceNumber: 'DMHO-WGL-2026-0734',
    representationDetails:
      'Filed formal public health representation regarding essential diabetic/hypertension medicine stock-out and 3-week non-functional X-ray machine at Hanamkonda Area Hospital.',
    responseReceived: 'DMHO acknowledged issue and issued urgent indent memo to central medical stores.',
    nextFollowUpDate: '2026-11-30',
    isPublic: true,
    recordedByUid: 'preview_leader_wgl',
    recordedByName: 'Warangal CJP Coordinator',
    recordedByRole: 'district_leader',
    zone: 'South Zone',
    state: 'Telangana',
    district: 'Warangal',
    createdAt: daysAgo(4),
  },
  {
    id: 'demo_dfu_0107',
    complaintId: 'CJP-JH-2026-100107',
    departmentName: 'State Pollution Control Board & District Collectorate',
    officeName: 'APPCB Regional Office, Visakhapatnam',
    officerDesignation: 'Environmental Engineer',
    contactDate: '2026-11-24',
    contactMethod: 'official_letter',
    officialReferenceNumber: 'APPCB-VSP-2026-3081',
    representationDetails:
      'Submitted formal complaint requesting night inspection and groundwater sampling near Gajuwaka Ward 64 lake due to suspected illegal industrial effluent dumping.',
    nextFollowUpDate: '2026-12-02',
    isPublic: true,
    recordedByUid: 'preview_leader_vsp',
    recordedByName: 'Visakhapatnam District Coordinator',
    recordedByRole: 'district_leader',
    zone: 'South Zone',
    state: 'Andhra Pradesh',
    district: 'Visakhapatnam',
    createdAt: daysAgo(2),
  },
];

export const DEMO_PUBLIC_RESPONSES: OfficialResponseRecord[] = [
  {
    id: 'demo_ores_0101',
    complaintId: 'CJP-JH-2026-100101',
    departmentName: 'HMWSSB / Municipal Water Works Department',
    authorityName: 'Deputy Executive Engineer, Quthbullapur Division',
    responseStage: 'resolved_verified',
    responseDate: '2026-11-23',
    responseSummaryTe:
      '200mm ప్రధాన వాల్వ్ మరియు దెబ్బతిన్న పైప్ భాగాన్ని పూర్తిగా మార్చాము. వార్డు 8లో తాగునీటి సరఫరా సాధారణ ఒత్తిడితో పునరుద్ధరించబడిందని CJP క్షేత్ర బృందం స్వతంత్రంగా ఆధారాలతో ధృవీకరించింది.',
    responseSummaryEn:
      'Damaged 200mm main valve replaced and pipeline pressure restored across Kompally Ward 8. Independently verified on-site with photographic evidence and resident confirmation.',
    officialReferenceNumber: 'HMWSSB-2026-88412',
    sourceUrl: 'https://pgportal.gov.in',
    isPublic: true,
    independentlyVerified: true,
    verifiedByUid: 'preview_moderator',
    recordedByUid: 'preview_leader_ts',
    recordedByName: 'Medchal-Malkajgiri CJP Coordinator',
    zone: 'South Zone',
    state: 'Telangana',
    district: 'Medchal-Malkajgiri',
    createdAt: daysAgo(2),
  },
  {
    id: 'demo_ores_0102',
    complaintId: 'CJP-JH-2026-100102',
    departmentName: 'Guntur Municipal Corporation — Engineering Wing',
    authorityName: 'Assistant Executive Engineer (Roads & Drainage)',
    responseStage: 'action_reported',
    responseDate: '2026-11-25',
    responseSummaryTe:
      'లక్ష్మీపురం వార్డు 5లోని రెండు తెరిచి ఉన్న మ్యాన్‌హోల్స్‌పై కొత్త ఆర్‌సిసి మూతలు ఏర్పాటు చేసి, రోడ్డు గుంతల పూడ్చివేత పనులు ప్రారంభించామని మున్సిపల్ అధికారి నివేదించారు (స్వతంత్ర ధృవీకరణ పెండింగ్).',
    responseSummaryEn:
      'Municipal Engineering Wing reported installing two reinforced manhole slabs and initiating asphalt patch repairs near the Lakshmipuram school road. Marked as Authority Reported Action pending independent field verification.',
    officialReferenceNumber: 'GMC-ENG-2026-4109',
    sourceUrl: 'https://pgportal.gov.in',
    isPublic: true,
    independentlyVerified: false,
    recordedByUid: 'preview_leader_ap',
    recordedByName: 'Guntur District CJP Coordinator',
    zone: 'South Zone',
    state: 'Andhra Pradesh',
    district: 'Guntur',
    createdAt: daysAgo(1),
  },
  {
    id: 'demo_ores_0103',
    complaintId: 'CJP-JH-2026-100103',
    departmentName: 'Social, BC & Tribal Welfare Scholarship Wing',
    authorityName: 'District Welfare Officer, Hyderabad',
    responseStage: 'acknowledged',
    responseDate: '2026-11-24',
    responseSummaryTe:
      'అంబర్‌పేట్ & విద్యానగర్ విద్యార్థుల 180 పెండింగ్ స్కాలర్‌షిప్ దరఖాస్తుల ప్రాతినిధ్యాన్ని స్వీకరించాము. కళాశాలల నోడల్ అధికారుల నుండి బయోమెట్రిక్ క్లియరెన్స్ నివేదిక కోరాము.',
    responseSummaryEn:
      'District Welfare Office officially acknowledged the representation for 180 pending post-matric scholarship applications and initiated college nodal verification review.',
    officialReferenceNumber: 'TS-WELF-2026-19204',
    sourceUrl: 'https://scholarships.gov.in',
    isPublic: true,
    independentlyVerified: false,
    recordedByUid: 'preview_leader_hyd',
    recordedByName: 'Hyderabad CJP State Coordinator',
    zone: 'South Zone',
    state: 'Telangana',
    district: 'Hyderabad',
    createdAt: daysAgo(2),
  },
  {
    id: 'demo_ores_0104',
    complaintId: 'CJP-JH-2026-100104',
    departmentName: 'Department of Health, Medical & Family Welfare (DMHO)',
    authorityName: 'District Medical & Health Officer, Warangal',
    responseStage: 'acknowledged',
    responseDate: '2026-11-23',
    responseSummaryTe:
      'హన్మకొండ ఏరియా ఆసుపత్రిలో మందుల స్టాక్ & ఎక్స్-రే మరమ్మతుపై వినతిపత్రం స్వీకరించబడింది. సెంట్రల్ మెడికల్ స్టోర్స్‌కు తక్షణ సరఫరా మెమో జారీ చేయబడింది.',
    responseSummaryEn:
      'DMHO Warangal acknowledged the representation regarding essential medicine shortages and the non-functional X-ray unit and issued an urgent supply & technician dispatch memo.',
    officialReferenceNumber: 'DMHO-WGL-2026-0734',
    sourceUrl: 'https://pgportal.gov.in',
    isPublic: true,
    independentlyVerified: false,
    recordedByUid: 'preview_leader_wgl',
    recordedByName: 'Warangal CJP Coordinator',
    zone: 'South Zone',
    state: 'Telangana',
    district: 'Warangal',
    createdAt: daysAgo(3),
  },
];

export const DEMO_PUBLIC_SOCIAL_POSTS: SocialMediaPostRecord[] = [
  {
    id: 'demo_smp_0101',
    complaintId: 'CJP-JH-2026-100101',
    categoryId: 'civic_infrastructure',
    templateType: 'civic_problem',
    platform: 'x',
    contentTe: 'కొంపల్లి వార్డు 8లో తాగునీటి పైప్‌లైన్ లీకేజీపై CJP జనతా హెల్ప్‌డెస్క్ అధికారిక ప్రాతినిధ్యం — పరిష్కారం స్వతంత్రంగా ధృవీకరించబడింది.',
    contentEn: 'Verified drinking water pipeline leak in Kompally Ward 8 raised with HMWSSB — valve replaced & supply independently verified restored.',
    taggedDepartmentName: 'HMWSSB / Municipal Water Works Department',
    taggedAccounts: [],
    approvedPhotoUrls: [],
    status: 'published',
    isFollowUp: false,
    approvalRequired: true,
    approvedByUid: 'preview_moderator',
    approvedByName: 'CJP Moderation Desk',
    publishedChannel: 'CJP Civic Accountability Bulletin',
    submissionReference: 'HMWSSB-2026-88412',
    publishedAt: daysAgo(8),
    zone: 'South Zone',
    state: 'Telangana',
    district: 'Medchal-Malkajgiri',
    createdByUid: 'preview_social',
    createdByName: 'CJP Social Media Desk',
    createdAt: daysAgo(8),
    updatedAt: daysAgo(2),
  },
  {
    id: 'demo_smp_0102',
    complaintId: 'CJP-JH-2026-100102',
    categoryId: 'civic_infrastructure',
    templateType: 'civic_problem',
    platform: 'whatsapp_channel',
    contentTe: 'గుంటూరు లక్ష్మీపురం వార్డు 5లో తెరిచి ఉన్న మ్యాన్‌హోల్స్ & రోడ్డు గుంతలపై GMC ఇంజనీరింగ్ విభాగానికి CJP వినతిపత్రం.',
    contentEn: 'Raised verified safety hazard of uncovered manholes & damaged road in Lakshmipuram Ward 5 with Guntur Municipal Corporation.',
    taggedDepartmentName: 'Guntur Municipal Corporation — Engineering Wing',
    taggedAccounts: [],
    approvedPhotoUrls: [],
    status: 'published',
    isFollowUp: false,
    approvalRequired: true,
    approvedByUid: 'preview_moderator',
    approvedByName: 'CJP Moderation Desk',
    publishedChannel: 'CJP Janata Helpdesk Channel',
    submissionReference: 'GMC-ENG-2026-4109',
    publishedAt: daysAgo(6),
    zone: 'South Zone',
    state: 'Andhra Pradesh',
    district: 'Guntur',
    createdByUid: 'preview_social',
    createdByName: 'CJP Social Media Desk',
    createdAt: daysAgo(6),
    updatedAt: daysAgo(1),
  },
  {
    id: 'demo_smp_0103',
    complaintId: 'CJP-JH-2026-100103',
    categoryId: 'education_students',
    templateType: 'student_issue',
    platform: 'x',
    contentTe: 'అంబర్‌పేట్ & విద్యానగర్ ప్రాంతాల్లో 180 మంది విద్యార్థుల స్కాలర్‌షిప్ జాప్యంపై జిల్లా సంక్షేమ అధికారికి CJP వినతిపత్రం.',
    contentEn: 'Submitted representation to District Welfare Office on behalf of 180 students affected by 9-month post-matric scholarship delay.',
    taggedDepartmentName: 'Social, BC & Tribal Welfare Scholarship Wing',
    taggedAccounts: [],
    approvedPhotoUrls: [],
    status: 'published',
    isFollowUp: false,
    approvalRequired: true,
    approvedByUid: 'preview_moderator',
    approvedByName: 'CJP Moderation Desk',
    publishedChannel: 'CJP Student Accountability Desk',
    submissionReference: 'TS-WELF-2026-19204',
    publishedAt: daysAgo(5),
    zone: 'South Zone',
    state: 'Telangana',
    district: 'Hyderabad',
    createdByUid: 'preview_social',
    createdByName: 'CJP Social Media Desk',
    createdAt: daysAgo(5),
    updatedAt: daysAgo(2),
  },
  {
    id: 'demo_smp_0105',
    complaintId: 'CJP-JH-2026-100105',
    categoryId: 'youth_employment',
    templateType: 'employment_problem',
    platform: 'facebook',
    contentTe: 'రాష్ట్ర నియామక బోర్డు గ్రూప్-3 ఫలితాలు & వెరిఫికేషన్ షెడ్యూల్ విడుదల కోరుతూ CJP ప్రజా నివేదన.',
    contentEn: 'Raising verified youth concern for timely publication of Group-3 recruitment selection results and verification schedule.',
    taggedDepartmentName: 'State Public Service Commission / Recruitment Board',
    taggedAccounts: [],
    approvedPhotoUrls: [],
    status: 'published',
    isFollowUp: false,
    approvalRequired: true,
    approvedByUid: 'preview_moderator',
    approvedByName: 'CJP Moderation Desk',
    publishedChannel: 'CJP Youth Employment Watch',
    publishedAt: daysAgo(3),
    zone: 'South Zone',
    state: 'Andhra Pradesh',
    district: 'NTR (Vijayawada)',
    createdByUid: 'preview_social',
    createdByName: 'CJP Social Media Desk',
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  },
];

export const DEMO_PUBLIC_ATTACHMENTS: AttachmentRecord[] = [
  {
    id: 'demo_att_0101',
    complaintId: 'CJP-JH-2026-100101',
    fileName: 'Kompally_Ward8_Water_Pipeline_Verification.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 245000,
    kind: 'resolution_evidence',
    storagePath: '/src/assets/images/civic_resolution_water_1795698888559.jpg',
    downloadUrl: '/src/assets/images/civic_resolution_water_1795698888559.jpg',
    isPublicApproved: true,
    isResolutionEvidence: true,
    uploadedByType: 'leader',
    createdAt: daysAgo(2),
  },
  {
    id: 'demo_att_0102',
    complaintId: 'CJP-JH-2026-100102',
    fileName: 'Lakshmipuram_Ward5_Road_Drainage_Site.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 268000,
    kind: 'photo',
    storagePath: '/src/assets/images/civic_resolution_road_1795698889093.jpg',
    downloadUrl: '/src/assets/images/civic_resolution_road_1795698889093.jpg',
    isPublicApproved: true,
    isResolutionEvidence: false,
    uploadedByType: 'leader',
    createdAt: daysAgo(6),
  },
];

export const DEMO_PUBLIC_CAMPAIGNS: CampaignRecord[] = [
  {
    id: 'demo_cmp_water_safety',
    titleTe: 'సురక్షిత తాగునీరు & మున్సిపల్ పైప్‌లైన్ జవాబుదారీతనం ప్రచారం',
    titleEn: 'Safe Drinking Water & Municipal Pipeline Accountability Drive',
    descriptionTe:
      'తెలంగాణ మరియు ఆంధ్రప్రదేశ్ పట్టణ, గ్రామీణ ప్రాంతాల్లో తాగునీటి సరఫరా అంతరాయం, పైప్‌లైన్ లీకేజీలు మరియు కలుషిత నీటి సమస్యలపై ధృవీకరించిన పౌర నివేదికలను సేకరించి మున్సిపల్ & RWS&S అధికారులకు సమర్పిస్తున్న సామూహిక ప్రజా ప్రాతినిధ్య కార్యక్రమం.',
    descriptionEn:
      'Collective citizen representation initiative compiling verified drinking water supply disruptions, leaking main pipelines, and contamination reports across Telangana and Andhra Pradesh for formal submission to Municipal Water Boards and RWS&S authorities.',
    categoryId: 'civic_infrastructure',
    affectedStates: ['Telangana', 'Andhra Pradesh'],
    affectedDistricts: ['Medchal-Malkajgiri', 'Hyderabad', 'Guntur', 'Visakhapatnam'],
    relatedComplaintCount: 3,
    responsibleLeaderName: 'South Zone CJP Civic Desk',
    responsibleRole: 'zone_leader',
    representationsCount: 3,
    governmentResponseSummary:
      'HMWSSB completed Kompally Ward 8 main valve replacement (independently verified). APPCB & GMC representations are under active follow-up.',
    latestPublicUpdate: '3 verified civic infrastructure issues linked with active department follow-ups.',
    status: 'active',
    moderatorApproved: true,
    approvedByUid: 'preview_moderator',
    createdByUid: 'preview_leader_ts',
    createdAt: daysAgo(9),
    updatedAt: daysAgo(1),
  },
  {
    id: 'demo_cmp_student_scholarships',
    titleTe: 'విద్యార్థుల స్కాలర్‌షిప్ & నియామక ఫలితాల పారదర్శకత ప్రచారం',
    titleEn: 'Student Scholarship & Fair Recruitment Timeline Campaign',
    descriptionTe:
      'పోస్ట్-మెట్రిక్ స్కాలర్‌షిప్ బకాయిలు, ఫీజు రీయింబర్స్‌మెంట్ జాప్యం మరియు ప్రభుత్వ ఉద్యోగ నియామక ఫలితాల ఆలస్యంపై విద్యార్థులు, యువత నుండి ధృవీకరించిన విజ్ఞప్తులను సంక్షేమ శాఖలు మరియు నియామక బోర్డుల దృష్టికి తీసుకెళ్తున్న ప్రచారం.',
    descriptionEn:
      'Advocating for clear release schedules on delayed post-matric scholarships and pending public service recruitment selection lists through verified student representations to Welfare Departments and Recruitment Boards.',
    categoryId: 'education_students',
    affectedStates: ['Telangana', 'Andhra Pradesh'],
    affectedDistricts: ['Hyderabad', 'NTR (Vijayawada)', 'Warangal'],
    relatedComplaintCount: 2,
    responsibleLeaderName: 'CJP State Youth & Student Wing',
    responsibleRole: 'state_leader',
    representationsCount: 2,
    governmentResponseSummary:
      'Hyderabad District Welfare Office acknowledged representation TS-WELF-2026-19204 and initiated institutional verification review.',
    latestPublicUpdate: 'Follow-up representation scheduled with District Welfare Office on Dec 1.',
    status: 'progress_recorded',
    moderatorApproved: true,
    approvedByUid: 'preview_moderator',
    createdByUid: 'preview_leader_hyd',
    createdAt: daysAgo(7),
    updatedAt: daysAgo(2),
  },
];

export const DEMO_WEEKLY_REPORTS: WeeklyReportRecord[] = [
  {
    id: 'demo_wkr_2026_w48',
    weekLabel: 'Week 48 · Nov 2026 Accountability Summary',
    periodStart: '2026-11-16',
    periodEnd: '2026-11-26',
    issuesReceived: 8,
    issuesVerified: 8,
    issuesAssigned: 7,
    representationsSubmitted: 5,
    officialResponsesReceived: 4,
    issuesResolvedWithEvidence: 1,
    issuesAwaitingAction: 7,
    summaryTe:
      'ఈ వారం తెలంగాణ మరియు ఆంధ్రప్రదేశ్‌లోని 8 జిల్లాల్లో 8 ప్రజా సమస్యలను ధృవీకరించి ప్రజా ట్రాకర్‌లో ప్రచురించాము. 5 అధికారిక శాఖ వినతిపత్రాలు సమర్పించగా, 4 ప్రభుత్వ స్పందనలు నమోదయ్యాయి. కొంపల్లి వార్డు 8 తాగునీటి సమస్య స్వతంత్ర ఆధారాలతో పరిష్కరించబడినట్లు ధృవీకరించాము.',
    summaryEn:
      'During this reporting window, 8 citizen issues across 8 districts in Telangana and Andhra Pradesh were factually verified and published. 5 official representations were filed with government authorities, 4 official responses were logged, and 1 civic water pipeline issue (CJP-JH-2026-100101) was independently verified as resolved with evidence.',
    published: true,
    publishedByUid: 'preview_moderator',
    publishedByName: 'CJP Public Accountability Desk',
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

export function getDemoPublicComplaintById(complaintId: string): PublicComplaintDTO | null {
  return DEMO_PUBLIC_COMPLAINTS.find((c) => c.complaintId === complaintId) ?? null;
}

export function getDemoUpdatesForComplaint(complaintId: string): ComplaintUpdateRecord[] {
  return DEMO_PUBLIC_UPDATES.filter((u) => u.complaintId === complaintId);
}

export function getDemoFollowupsForComplaint(complaintId: string): DepartmentFollowupRecord[] {
  return DEMO_PUBLIC_FOLLOWUPS.filter((f) => f.complaintId === complaintId);
}

export function getDemoResponsesForComplaint(complaintId: string): OfficialResponseRecord[] {
  return DEMO_PUBLIC_RESPONSES.filter((r) => r.complaintId === complaintId);
}

export function getDemoSocialPostsForComplaint(complaintId: string): SocialMediaPostRecord[] {
  return DEMO_PUBLIC_SOCIAL_POSTS.filter((p) => p.complaintId === complaintId);
}

export function getDemoAttachmentsForComplaint(complaintId: string): AttachmentRecord[] {
  return DEMO_PUBLIC_ATTACHMENTS.filter((a) => a.complaintId === complaintId);
}

export function getLocalizedComplaintTitle(item: PublicComplaintDTO, lang: AppLanguage): string {
  if (lang === 'en') return item.titleEn || item.title;
  if (lang === 'hi') return item.titleHi || item.titleEn || item.title;
  return item.title;
}

export function getLocalizedComplaintDescription(item: PublicComplaintDTO, lang: AppLanguage): string {
  if (lang === 'en') return item.publicDescriptionEn || item.publicDescription;
  if (lang === 'hi') return item.publicDescriptionHi || item.publicDescriptionEn || item.publicDescription;
  return item.publicDescription;
}

export function getLocalizedComplaintResolution(
  item: PublicComplaintDTO,
  lang: AppLanguage
): string | undefined {
  if (lang === 'en') return item.resolutionSummaryEn || item.resolutionSummary;
  if (lang === 'hi') return item.resolutionSummaryHi || item.resolutionSummaryEn || item.resolutionSummary;
  return item.resolutionSummary;
}

export function getLocalizedUpdateMessage(update: ComplaintUpdateRecord, lang: AppLanguage): string {
  if (lang === 'en') return update.messageEn || update.message;
  if (lang === 'hi') return update.messageHi || update.messageEn || update.message;
  return update.message;
}
