import type { DepartmentDirectoryEntry, HelpdeskCategory } from './types.ts';

export interface StateGeography {
  id: string;
  zone: string;
  nameEn: string;
  nameTe: string;
  nameHi: string;
  districts: {
    id: string;
    nameEn: string;
    nameTe: string;
    nameHi: string;
    constituencies: string[];
  }[];
}

export const GEOGRAPHY_STATES: StateGeography[] = [
  {
    id: 'telangana',
    zone: 'South Zone',
    nameEn: 'Telangana',
    nameTe: 'తెలంగాణ',
    nameHi: 'तेलंगाना',
    districts: [
      {
        id: 'medchal_malkajgiri',
        nameEn: 'Medchal-Malkajgiri',
        nameTe: 'మేడ్చల్-మల్కాజిగిరి',
        nameHi: 'मेडचल-मलकाजगिरी',
        constituencies: ['Quthbullapur', 'Malkajgiri', 'Kukatpally', 'Uppal', 'Medchal'],
      },
      {
        id: 'hyderabad',
        nameEn: 'Hyderabad',
        nameTe: 'హైదరాబాద్',
        nameHi: 'हैदराबाद',
        constituencies: ['Khairatabad', 'Jubilee Hills', 'Secunderabad', 'Musheerabad', 'Amberpet', 'Goshamahal', 'Sanathnagar'],
      },
      {
        id: 'rangareddy',
        nameEn: 'Rangareddy',
        nameTe: 'రంగారెడ్డి',
        nameHi: 'रंगारेड्डी',
        constituencies: ['Serilingampally', 'Rajendranagar', 'LB Nagar', 'Maheshwaram', 'Ibrahimpatnam', 'Chevella', 'Shadnagar'],
      },
      {
        id: 'warangal',
        nameEn: 'Warangal',
        nameTe: 'వరంగల్',
        nameHi: 'वारंगल',
        constituencies: ['Warangal East', 'Warangal West', 'Wardhannapet', 'Narsampet'],
      },
      {
        id: 'karimnagar',
        nameEn: 'Karimnagar',
        nameTe: 'కరీంనగర్',
        nameHi: 'करीमनगर',
        constituencies: ['Karimnagar', 'Choppadandi', 'Huzurabad', 'Manakondur'],
      },
      {
        id: 'khammam',
        nameEn: 'Khammam',
        nameTe: 'ఖమ్మం',
        nameHi: 'खम्मम',
        constituencies: ['Khammam', 'Palair', 'Madhira', 'Wyra', 'Sathupalle'],
      },
      {
        id: 'nizamabad',
        nameEn: 'Nizamabad',
        nameTe: 'నిజామాబాద్',
        nameHi: 'निजामाबाद',
        constituencies: ['Nizamabad Urban', 'Nizamabad Rural', 'Bodhan', 'Armoor', 'Balkonda'],
      },
      {
        id: 'nalgonda',
        nameEn: 'Nalgonda',
        nameTe: 'నల్గొండ',
        nameHi: 'नलगोंडा',
        constituencies: ['Nalgonda', 'Miryalaguda', 'Devarakonda', 'Nagarjuna Sagar', 'Munugode'],
      },
    ],
  },
  {
    id: 'andhra_pradesh',
    zone: 'South Zone',
    nameEn: 'Andhra Pradesh',
    nameTe: 'ఆంధ్రప్రదేశ్',
    nameHi: 'आंध्र प्रदेश',
    districts: [
      {
        id: 'guntur',
        nameEn: 'Guntur',
        nameTe: 'గుంటూరు',
        nameHi: 'गुंटूर',
        constituencies: ['Guntur East', 'Guntur West', 'Mangalagiri', 'Tenali', 'Ponnur', 'Prathipadu', 'Tadikonda'],
      },
      {
        id: 'ntr_vijayawada',
        nameEn: 'NTR (Vijayawada)',
        nameTe: 'ఎన్టీఆర్ (విజయవాడ)',
        nameHi: 'एनटीआर (विजयवाड़ा)',
        constituencies: ['Vijayawada Central', 'Vijayawada East', 'Vijayawada West', 'Mylavaram', 'Nandigama', 'Jaggayyapeta', 'Tiruvuru'],
      },
      {
        id: 'visakhapatnam',
        nameEn: 'Visakhapatnam',
        nameTe: 'విశాఖపట్నం',
        nameHi: 'विशाखापत्तनम',
        constituencies: ['Visakhapatnam East', 'Visakhapatnam West', 'Visakhapatnam North', 'Visakhapatnam South', 'Bhimili', 'Gajuwaka'],
      },
      {
        id: 'tirupati',
        nameEn: 'Tirupati',
        nameTe: 'తిరుపతి',
        nameHi: 'तिरुपति',
        constituencies: ['Tirupati', 'Chandragiri', 'Srikalahasti', 'Sullurpeta', 'Gudur', 'Venkatagiri'],
      },
      {
        id: 'kurnool',
        nameEn: 'Kurnool',
        nameTe: 'కర్నూలు',
        nameHi: 'कर्नूल',
        constituencies: ['Kurnool', 'Adoni', 'Yemmiganur', 'Pattikonda', 'Kodumur', 'Mantralayam'],
      },
      {
        id: 'east_godavari',
        nameEn: 'East Godavari',
        nameTe: 'తూర్పు గోదావరి',
        nameHi: 'पूर्वी गोदावरी',
        constituencies: ['Rajahmundry City', 'Rajahmundry Rural', 'Kovvur', 'Nidadavole', 'Anaparthy', 'Rajanagaram'],
      },
      {
        id: 'nellore',
        nameEn: 'SPSR Nellore',
        nameTe: 'నెల్లూరు',
        nameHi: 'नेल्लोर',
        constituencies: ['Nellore City', 'Nellore Rural', 'Kavali', 'Atmakur', 'Kovur', 'Udayagiri'],
      },
      {
        id: 'anantapur',
        nameEn: 'Anantapur',
        nameTe: 'అనంతపురం',
        nameHi: 'अनंतपुर',
        constituencies: ['Anantapur Urban', 'Raptadu', 'Tadipatri', 'Guntakal', 'Rayadurg', 'Kalyandurg'],
      },
    ],
  },
];

export function resolveZoneForState(stateName: string): string {
  const match = GEOGRAPHY_STATES.find(
    (s) => s.nameEn.toLowerCase() === stateName.toLowerCase() || s.nameTe === stateName
  );
  return match?.zone ?? 'South Zone';
}

/**
 * Six Configurable Public Issue Departments (Master Prompt Section 5)
 */
export const DEFAULT_HELPDESK_CATEGORIES: Omit<HelpdeskCategory, 'updatedAt'>[] = [
  {
    id: 'education_students',
    nameTe: 'విద్యార్థుల సమస్యలు',
    nameEn: 'Education & Student Issues',
    nameHi: 'शिक्षा और छात्र समस्याएं',
    active: true,
    sortOrder: 1,
    subcategories: [
      { id: 'exam_irregularities', nameTe: 'పరీక్షల అవకతవకలు', nameEn: 'Examination irregularities', nameHi: 'परीक्षा अनियमितताएं' },
      { id: 'paper_leaks_cancellations', nameTe: 'ప్రశ్నపత్రాల లీకేజీ & రద్దు', nameEn: 'Paper leaks and examination cancellations', nameHi: 'पेपर लीक और परीक्षा रद्दीकरण' },
      { id: 'delayed_exam_results', nameTe: 'పరీక్ష ఫలితాల జాప్యం', nameEn: 'Delayed examination results', nameHi: 'परीक्षा परिणाम में देरी' },
      { id: 'scholarship_delays', nameTe: 'స్కాలర్‌షిప్ & ఫీజు రీయింబర్స్‌మెంట్ జాప్యం', nameEn: 'Scholarship delays', nameHi: 'छात्रवृत्ति में देरी' },
      { id: 'college_fee_problems', nameTe: 'కళాశాల ఫీజు సమస్యలు', nameEn: 'College fee problems', nameHi: 'कॉलेज फीस समस्याएं' },
      { id: 'hostel_conditions', nameTe: 'హాస్టల్ వసతుల లోపాలు', nameEn: 'Hostel conditions', nameHi: 'छात्रावास की स्थिति' },
      { id: 'campus_infrastructure', nameTe: 'క్యాంపస్ & పాఠశాల మౌలిక వసతులు', nameEn: 'Campus infrastructure', nameHi: 'परिसर अवसंरचना' },
      { id: 'student_safety', nameTe: 'విద్యార్థుల భద్రత', nameEn: 'Student safety', nameHi: 'छात्र सुरक्षा' },
      { id: 'university_certificate_delays', nameTe: 'యూనివర్సిటీ సర్టిఫికెట్ల జాప్యం', nameEn: 'University certificate delays', nameHi: 'विश्वविद्यालय प्रमाणपत्र में देरी' },
    ],
  },
  {
    id: 'youth_employment',
    nameTe: 'యువత ఉపాధి',
    nameEn: 'Youth & Employment',
    nameHi: 'युवा और रोजगार',
    active: true,
    sortOrder: 2,
    subcategories: [
      { id: 'delayed_govt_recruitment', nameTe: 'ప్రభుత్వ ఉద్యోగ నియామకాల జాప్యం', nameEn: 'Delayed government recruitment', nameHi: 'सरकारी भर्ती में देरी' },
      { id: 'recruitment_exam_problems', nameTe: 'నియామక పరీక్షల సమస్యలు', nameEn: 'Recruitment examination problems', nameHi: 'भर्ती परीक्षा समस्याएं' },
      { id: 'delayed_selection_results', nameTe: 'ఎంపిక ఫలితాల జాప్యం', nameEn: 'Delayed selection results', nameHi: 'चयन परिणाम में देरी' },
      { id: 'pending_joining_letters', nameTe: 'జాయినింగ్ లెటర్ల పెండింగ్', nameEn: 'Pending joining letters', nameHi: 'लंबित नियुक्ति पत्र' },
      { id: 'recruitment_irregularities', nameTe: 'నియామక అవకతవకలు', nameEn: 'Recruitment irregularities', nameHi: 'भर्ती अनियमितताएं' },
      { id: 'internship_exploitation', nameTe: 'ఇంటర్న్‌షిప్ దోపిడీ', nameEn: 'Internship exploitation', nameHi: 'इंटर्नशिप शोषण' },
      { id: 'employment_fraud', nameTe: 'ఉద్యోగ మోసాలు', nameEn: 'Employment fraud', nameHi: 'रोजगार धोखाधड़ी' },
      { id: 'unfair_hiring_practices', nameTe: 'అన్యాయమైన నియామక విధానాలు', nameEn: 'Unfair hiring practices', nameHi: 'अनुचित भर्ती प्रथाएं' },
    ],
  },
  {
    id: 'civic_infrastructure',
    nameTe: 'ప్రజా సమస్యలు',
    nameEn: 'Civic & Infrastructure Issues',
    nameHi: 'नागरिक और बुनियादी ढांचा',
    active: true,
    sortOrder: 3,
    subcategories: [
      { id: 'dangerous_potholes', nameTe: 'ప్రమాదకరమైన గుంతలు', nameEn: 'Dangerous potholes', nameHi: 'खतरनाक गड्ढे' },
      { id: 'damaged_roads', nameTe: 'దెబ్బతిన్న రోడ్లు', nameEn: 'Damaged roads', nameHi: 'क्षतिग्रस्त सड़कें' },
      { id: 'open_manholes', nameTe: 'తెరిచి ఉన్న మ్యాన్‌హోల్స్', nameEn: 'Open manholes', nameHi: 'खुले मैनहोल' },
      { id: 'broken_streetlights', nameTe: 'పనిచేయని వీధి దీపాలు', nameEn: 'Broken streetlights', nameHi: 'खराब स्ट्रीटलाइट्स' },
      { id: 'water_supply', nameTe: 'తాగునీటి సరఫరా', nameEn: 'Water supply', nameHi: 'पेयजल आपूर्ति' },
      { id: 'drainage_problems', nameTe: 'డ్రైనేజీ సమస్యలు', nameEn: 'Drainage problems', nameHi: 'जल निकासी समस्याएं' },
      { id: 'garbage_collection', nameTe: 'చెత్త సేకరణ & పారిశుధ్యం', nameEn: 'Garbage collection', nameHi: 'कचरा संग्रहण' },
      { id: 'public_toilets', nameTe: 'ప్రజా మరుగుదొడ్లు', nameEn: 'Public toilets', nameHi: 'सार्वजनिक शौचालय' },
      { id: 'public_transport', nameTe: 'ప్రజా రవాణా / బస్సు సౌకర్యం', nameEn: 'Public transport', nameHi: 'सार्वजनिक परिवहन' },
      { id: 'incomplete_infrastructure', nameTe: 'అసంపూర్తి ప్రజా నిర్మాణాలు', nameEn: 'Incomplete public infrastructure', nameHi: 'अधूरा सार्वजनिक निर्माण' },
      { id: 'lake_encroachment', nameTe: 'చెరువుల ఆక్రమణ', nameEn: 'Lake encroachment', nameHi: 'झील अतिक्रमण' },
      { id: 'environmental_pollution', nameTe: 'పర్యావరణ కాలుష్యం', nameEn: 'Environmental pollution', nameHi: 'पर्यावरण प्रदूषण' },
    ],
  },
  {
    id: 'govt_public_services',
    nameTe: 'ప్రభుత్వ సేవలు',
    nameEn: 'Government & Public Services',
    nameHi: 'सरकारी और सार्वजनिक सेवाएं',
    active: true,
    sortOrder: 4,
    subcategories: [
      { id: 'delayed_certificates', nameTe: 'ధృవీకరణ పత్రాల జాప్యం', nameEn: 'Delayed certificates', nameHi: 'प्रमाणपत्रों में देरी' },
      { id: 'ration_card_problems', nameTe: 'రేషన్ కార్డు సమస్యలు', nameEn: 'Ration card problems', nameHi: 'राशन कार्ड समस्याएं' },
      { id: 'pension_delays', nameTe: 'పింఛను జాప్యం', nameEn: 'Pension delays', nameHi: 'पेंशन में देरी' },
      { id: 'welfare_scheme_access', nameTe: 'సంక్షేమ పథకాల అందజేత', nameEn: 'Welfare scheme access', nameHi: 'कल्याण योजनाओं तक पहुंच' },
      { id: 'revenue_dept_issues', nameTe: 'రెవెన్యూ శాఖ సమస్యలు', nameEn: 'Revenue department issues', nameHi: 'राजस्व विभाग समस्याएं' },
      { id: 'electoral_roll_errors', nameTe: 'ఓటరు జాబితా లోపాలు', nameEn: 'Electoral roll errors', nameHi: 'मतदाता सूची त्रुटियां' },
      { id: 'govt_portal_problems', nameTe: 'ప్రభుత్వ పోర్టల్ లోపాలు', nameEn: 'Government portal problems', nameHi: 'सरकारी पोर्टल समस्याएं' },
      { id: 'delayed_public_services', nameTe: 'ప్రజా సేవల ఆలస్యం', nameEn: 'Delayed public services', nameHi: 'सार्वजनिक सेवाओं में देरी' },
    ],
  },
  {
    id: 'healthcare_public_health',
    nameTe: 'ప్రజారోగ్యం',
    nameEn: 'Healthcare & Public Health',
    nameHi: 'स्वास्थ्य सेवा और जन स्वास्थ्य',
    active: true,
    sortOrder: 5,
    subcategories: [
      { id: 'govt_hospital_facilities', nameTe: 'ప్రభుత్వ ఆసుపత్రి సదుపాయాలు', nameEn: 'Government hospital facilities', nameHi: 'सरकारी अस्पताल सुविधाएं' },
      { id: 'medicine_shortages', nameTe: 'మందుల కొరత', nameEn: 'Medicine shortages', nameHi: 'दवाओं की कमी' },
      { id: 'medical_equipment_problems', nameTe: 'వైద్య పరికరాల లోపాలు', nameEn: 'Medical equipment problems', nameHi: 'चिकित्सा उपकरण समस्याएं' },
      { id: 'staff_shortages', nameTe: 'వైద్యులు & సిబ్బంది కొరత', nameEn: 'Staff shortages', nameHi: 'चिकित्सा कर्मचारियों की कमी' },
      { id: 'public_health_infra', nameTe: 'ప్రజారోగ్య మౌలిక వసతులు', nameEn: 'Public health infrastructure', nameHi: 'जन स्वास्थ्य अवसंरचना' },
      { id: 'hospital_sanitation', nameTe: 'ఆసుపత్రుల పరిసరాల పారిశుధ్యం', nameEn: 'Sanitation around hospitals', nameHi: 'अस्पतालों के आसपास स्वच्छता' },
      { id: 'clinic_accessibility', nameTe: 'ప్రాథమిక ఆరోగ్య కేంద్రాల అందుబాటు', nameEn: 'Public clinic accessibility', nameHi: 'सार्वजनिक क्लिनिक पहुंच' },
    ],
  },
  {
    id: 'consumer_environment',
    nameTe: 'వినియోగదారులు మరియు పర్యావరణం',
    nameEn: 'Consumer & Environment',
    nameHi: 'उपभोक्ता और पर्यावरण',
    active: true,
    sortOrder: 6,
    subcategories: [
      { id: 'consumer_complaints', nameTe: 'వినియోగదారుల ఫిర్యాదులు', nameEn: 'Consumer complaints', nameHi: 'उपभोक्ता शिकायतें' },
      { id: 'coaching_fee_disputes', nameTe: 'కోచింగ్ సెంటర్ ఫీజు వివాదాలు', nameEn: 'Coaching centre fee disputes', nameHi: 'कोचिंग सेंटर फीस विवाद' },
      { id: 'service_refund_problems', nameTe: 'సేవలు & రీఫండ్ సమస్యలు', nameEn: 'Service and refund problems', nameHi: 'सेवा और रिफंड समस्याएं' },
      { id: 'env_pollution', nameTe: 'పర్యావరణ కాలుష్యం', nameEn: 'Environmental pollution', nameHi: 'पर्यावरण प्रदूषण' },
      { id: 'illegal_tree_cutting', nameTe: 'అక్రమ చెట్ల నరికివేత', nameEn: 'Illegal tree cutting', nameHi: 'अवैध पेड़ कटाई' },
      { id: 'env_lake_encroachment', nameTe: 'చెరువు ఆక్రమణలు', nameEn: 'Lake encroachment', nameHi: 'झील अतिक्रमण' },
      { id: 'water_contamination', nameTe: 'నీటి కాలుష్యం', nameEn: 'Water contamination', nameHi: 'जल प्रदूषण' },
      { id: 'local_env_hazards', nameTe: 'స్థానిక పర్యావరణ ప్రమాదాలు', nameEn: 'Local environmental hazards', nameHi: 'स्थानीय पर्यावरणीय खतरे' },
    ],
  },
];

/**
 * Verified Government Department Guidance Directory Baseline.
 * Strictly uses real, verified Indian statutory portals or directs citizens honestly
 * to their local municipal/district authority—NEVER invents phone numbers or URLs.
 */
export const DEFAULT_DEPARTMENT_DIRECTORY: Omit<DepartmentDirectoryEntry, 'updatedAt'>[] = [
  {
    id: 'dir_civic_roads',
    categoryId: 'civic_infrastructure',
    subcategoryId: 'dangerous_potholes',
    state: 'All India',
    departmentNameEn: 'Municipal Corporation / Panchayat Raj & Roads & Buildings (R&B) Department',
    departmentNameTe: 'మున్సిపల్ కార్పొరేషన్ / పంచాయతీ రాజ్ & రోడ్లు భవనాల (R&B) శాఖ',
    authorityTitleEn: 'Municipal Commissioner / Executive Engineer (R&B / Panchayat Raj)',
    authorityTitleTe: 'మున్సిపల్ కమిషనర్ / ఎగ్జిక్యూటివ్ ఇంజనీర్ (R&B / పంచాయతీ రాజ్)',
    grievanceScopeEn: 'Road potholes, damaged town/village roads, open manholes, footpaths, and incomplete road works.',
    grievanceScopeTe: 'రోడ్లపై గుంతలు, దెబ్బతిన్న రహదారులు, తెరిచి ఉన్న మ్యాన్‌హోల్స్ మరియు అసంపూర్తి రోడ్డు పనులు.',
    officialPortalUrl: 'https://pgportal.gov.in',
    officialHelpline: '',
    requiredDocuments: [
      'Geotagged or clear location photograph of the road/manhole',
      'Exact street/ward/mandal landmark description',
      'Copy of earlier municipal complaint token (if filed)',
    ],
    instructionsTe:
      'ముందుగా మీ స్థానిక మున్సిపల్ కార్యాలయం లేదా గ్రామ పంచాయతీలో ఫోటో ఆధారాలతో రాతపూర్వక ఫిర్యాదు సమర్పించి రసీదు (Token) తీసుకోండి. జాప్యం జరిగితే CJP జనతా హెల్ప్‌డెస్క్‌లో నమోదు చేయండి.',
    instructionsEn:
      'Submit a written or online representation with clear photographs to your local Municipal Corporation, Municipality, or Gram Panchayat Engineering wing and retain the acknowledgement number. File on CJP Janata Helpdesk if follow-up assistance is needed.',
    verifiedDate: '2026-11-26',
    active: true,
  },
  {
    id: 'dir_civic_water',
    categoryId: 'civic_infrastructure',
    subcategoryId: 'water_supply',
    state: 'All India',
    departmentNameEn: 'Municipal Water Supply Board / Rural Water Supply & Sanitation (RWS&S)',
    departmentNameTe: 'మున్సిపల్ తాగునీటి సరఫరా బోర్డు / గ్రామీణ నీటి సరఫరా శాఖ (RWS&S)',
    authorityTitleEn: 'Assistant Engineer / Deputy Executive Engineer (Water Works)',
    authorityTitleTe: 'అసిస్టెంట్ ఇంజనీర్ / డిప్యూటీ ఎగ్జిక్యూటివ్ ఇంజనీర్ (నీటి సరఫరా)',
    grievanceScopeEn: 'Irregular drinking water supply, pipeline bursts, drainage cross-contamination, and non-working borewells.',
    grievanceScopeTe: 'తాగునీటి సరఫరా అంతరాయం, పైప్‌లైన్ లీకేజీలు, కలుషిత నీరు మరియు బోరువెల్ మరమ్మతులు.',
    officialPortalUrl: 'https://pgportal.gov.in',
    officialHelpline: '',
    requiredDocuments: [
      'Water connection CAN / consumer number (if urban)',
      'Photograph of leaking pipe or affected area',
      'Ward / village locality details',
    ],
    instructionsTe:
      'నగర ప్రాంతాల్లో నీటి బోర్డు (HMWSSB / మున్సిపల్ వాటర్ వర్క్స్) లో, గ్రామాల్లో RWS&S అసిస్టెంట్ ఇంజనీర్ వద్ద ఫిర్యాదు నమోదు చేయండి.',
    instructionsEn:
      'Log the complaint with your urban Water Supply Board (e.g., HMWSSB / Municipal Water Works) or Rural Water Supply (RWS&S) office with locality details and photos.',
    verifiedDate: '2026-11-26',
    active: true,
  },
  {
    id: 'dir_education_scholarship',
    categoryId: 'education_students',
    subcategoryId: 'scholarship_delays',
    state: 'All India',
    departmentNameEn: 'Department of Higher Education / Social, Tribal & BC Welfare Scholarship Wing',
    departmentNameTe: 'ఉన్నత విద్యా శాఖ / సాంఘిక, గిరిజన & బీసీ సంక్షేమ స్కాలర్‌షిప్ విభాగం',
    authorityTitleEn: 'District Welfare Officer / College Nodal Scholarship Officer',
    authorityTitleTe: 'జిల్లా సంక్షేమ అధికారి / కళాశాల స్కాలర్‌షిప్ నోడల్ అధికారి',
    grievanceScopeEn: 'Pending post-matric scholarships, fee reimbursement delays, institutional verification holds, and university certificate delays.',
    grievanceScopeTe: 'పోస్ట్-మెట్రిక్ స్కాలర్‌షిప్‌లు, ఫీజు రీయింబర్స్‌మెంట్ జాప్యం, బయోమెట్రిక్/వెరిఫికేషన్ పెండింగ్ మరియు యూనివర్సిటీ సర్టిఫికెట్ల ఆలస్యం.',
    officialPortalUrl: 'https://scholarships.gov.in',
    officialHelpline: '',
    requiredDocuments: [
      'Scholarship Application ID & Academic Year',
      'Bonafide certificate & Institution verification status screenshot',
      'Bank Aadhaar seeding confirmation (keep full Aadhaar number private)',
    ],
    instructionsTe:
      'మీ కళాశాల నోడల్ అధికారి ద్వారా అప్లికేషన్ స్టేటస్ నిర్ధారించుకుని, కేంద్ర స్కాలర్‌షిప్ అయితే National Scholarship Portal లో, రాష్ట్ర స్కాలర్‌షిప్ అయితే జిల్లా సంక్షేమ అధికారి కార్యాలయంలో రిప్రజెంటేషన్ ఇవ్వండి.',
    instructionsEn:
      'Verify institutional approval status with your College Nodal Officer first, then submit a grievance on the National Scholarship Portal (for central schemes) or at the District Welfare Officer office (for state schemes).',
    verifiedDate: '2026-11-26',
    active: true,
  },
  {
    id: 'dir_youth_recruitment',
    categoryId: 'youth_employment',
    subcategoryId: 'delayed_govt_recruitment',
    state: 'All India',
    departmentNameEn: 'State Public Service Commission / Concerned Recruitment Board & Labour Department',
    departmentNameTe: 'రాష్ట్ర పబ్లిక్ సర్వీస్ కమిషన్ / సంబంధిత నియామక బోర్డు & కార్మిక శాఖ',
    authorityTitleEn: 'Secretary, Recruitment Commission / Assistant Commissioner of Labour',
    authorityTitleTe: 'కార్యదర్శి, నియామక కమిషన్ / అసిస్టెంట్ కమిషనర్ ఆఫ్ లేబర్',
    grievanceScopeEn: 'Delayed exam schedules/results, pending appointment letters, recruitment irregularities, and workplace/internship exploitation.',
    grievanceScopeTe: 'నియామక పరీక్షల జాప్యం, ఫలితాల ఆలస్యం, పెండింగ్ జాయినింగ్ లెటర్లు మరియు ప్రైవేట్ ఇంటర్న్‌షిప్/ఉద్యోగ దోపిడీ.',
    officialPortalUrl: 'https://pgportal.gov.in',
    officialHelpline: '',
    requiredDocuments: [
      'Notification number & Hall ticket / Registration number (redact personal ID numbers before public sharing)',
      'Official timeline or notice copies',
      'Offer letter or internship communication (for employment disputes)',
    ],
    instructionsTe:
      'ప్రభుత్వ నియామక సమస్యలపై సంబంధిత కమిషన్ కార్యదర్శికి మరియు CPGRAMS ద్వారా ప్రాతినిధ్యం సమర్పించండి. ప్రైవేట్ ఉద్యోగ/ఇంటర్న్‌షిప్ మోసాలపై జిల్లా కార్మిక శాఖలో ఫిర్యాదు చేయండి.',
    instructionsEn:
      'Submit a formal representation to the Secretary of the respective Recruitment Board/Commission or through CPGRAMS. For private internship exploitation or wage theft, approach the District Labour Commissioner.',
    verifiedDate: '2026-11-26',
    active: true,
  },
  {
    id: 'dir_govt_ration_pension',
    categoryId: 'govt_public_services',
    subcategoryId: 'ration_card_problems',
    state: 'All India',
    departmentNameEn: 'Civil Supplies Department / Revenue (Tahsildar) & Social Security Pension Office',
    departmentNameTe: 'పౌర సరఫరాల శాఖ / రెవెన్యూ (తహసీల్దార్) & సామాజిక భద్రతా పింఛను కార్యాలయం',
    authorityTitleEn: 'Mandal Revenue Officer (Tahsildar) / District Civil Supplies Officer',
    authorityTitleTe: 'మండల రెవెన్యూ అధికారి (తహసీల్దార్) / జిల్లా పౌర సరఫరాల అధికారి',
    grievanceScopeEn: 'Ration card additions/corrections, PDS distribution issues, old-age/widow/disability pension delays, and revenue certificates.',
    grievanceScopeTe: 'రేషన్ కార్డు మార్పులు, బియ్యం పంపిణీ లోపాలు, వృద్ధాప్య/వితంతు/దివ్యాంగ పింఛన్ల జాప్యం మరియు రెవెన్యూ సర్టిఫికెట్లు.',
    officialPortalUrl: 'https://pgportal.gov.in',
    officialHelpline: '',
    requiredDocuments: [
      'Application / MeeSeva / Grama Sachivalayam acknowledgement number',
      'Ration card / Pension ID (keep private — never post publicly)',
      'Address proof & eligibility certificate copy',
    ],
    instructionsTe:
      'మీసేవ / గ్రామ సచివాలయం రసీదు నంబరుతో తహసీల్దార్ లేదా మండల పరిషత్ అభివృద్ధి అధికారి (MPDO) కార్యాలయంలో ప్రజావాణి / గ్రీవెన్స్ రోజున దరఖాస్తు చేయండి.',
    instructionsEn:
      'Carry your MeeSeva or Sachivalayam receipt number to the Tahsildar (for Civil Supplies/Revenue) or MPDO/Municipal office (for Pensions) during the weekly grievance day.',
    verifiedDate: '2026-11-26',
    active: true,
  },
  {
    id: 'dir_govt_electoral',
    categoryId: 'govt_public_services',
    subcategoryId: 'electoral_roll_errors',
    state: 'All India',
    departmentNameEn: 'Election Commission of India — Electoral Registration Officer (ERO)',
    departmentNameTe: 'భారత ఎన్నికల సంఘం — ఎలక్టోరల్ రిజిస్ట్రేషన్ ఆఫీసర్ (ERO)',
    authorityTitleEn: 'Electoral Registration Officer (ERO) / Booth Level Officer (BLO)',
    authorityTitleTe: 'ఎలక్టోరల్ రిజిస్ట్రేషన్ ఆఫీసర్ (ERO) / బూత్ స్థాయి అధికారి (BLO)',
    grievanceScopeEn: 'Missing voter names, wrong constituency mapping, address corrections, and EPIC card delays.',
    grievanceScopeTe: 'ఓటరు జాబితాలో పేరు తొలగింపు, చిరునామా మార్పులు మరియు ఓటరు కార్డు జాప్యం.',
    officialPortalUrl: 'https://voters.eci.gov.in',
    officialHelpline: '1950',
    requiredDocuments: [
      'Form 6 / Form 8 reference ID (if submitted)',
      'EPIC number & polling station number',
    ],
    instructionsTe:
      'భారత ఎన్నికల సంఘం అధికారిక పోర్టల్ voters.eci.gov.in లేదా 1950 హెల్ప్‌లైన్ ద్వారా మీ ఓటరు వివరాలు సరిదిద్దుకోవచ్చు.',
    instructionsEn:
      'Use the official Election Commission of India Voters Service Portal (voters.eci.gov.in) or call the verified national voter helpline 1950 to verify or correct electoral roll entries.',
    verifiedDate: '2026-11-26',
    active: true,
  },
  {
    id: 'dir_health_hospitals',
    categoryId: 'healthcare_public_health',
    subcategoryId: 'medicine_shortages',
    state: 'All India',
    departmentNameEn: 'Department of Health, Medical & Family Welfare / Hospital Superintendent',
    departmentNameTe: 'వైద్య, ఆరోగ్య & కుటుంబ సంక్షేమ శాఖ / ప్రభుత్వ ఆసుపత్రి సూపరింటెండెంట్',
    authorityTitleEn: 'District Medical & Health Officer (DMHO) / Hospital Medical Superintendent',
    authorityTitleTe: 'జిల్లా వైద్య ఆరోగ్య అధికారి (DMHO) / ఆసుపత్రి మెడికల్ సూపరింటెండెంట్',
    grievanceScopeEn: 'Essential medicine shortages, non-functional diagnostic equipment, doctor/nurse vacancies, and sanitation in public hospitals.',
    grievanceScopeTe: 'ప్రభుత్వ ఆసుపత్రుల్లో మందుల కొరత, వైద్య పరికరాల మరమ్మతులు, సిబ్బంది కొరత మరియు ఆసుపత్రి పారిశుధ్యం.',
    officialPortalUrl: 'https://pgportal.gov.in',
    officialHelpline: '',
    requiredDocuments: [
      'Hospital / PHC name & date of visit',
      'OP ticket or prescription noting unavailable medicines (redact patient medical privacy)',
      'Photographs of sanitation/infrastructure issues (never photograph patients without consent)',
    ],
    instructionsTe:
      'ముందుగా ఆసుపత్రి సూపరింటెండెంట్ లేదా జిల్లా వైద్య ఆరోగ్య అధికారి (DMHO) కార్యాలయంలో లిఖితపూర్వకంగా ఫిర్యాదు చేయండి. అత్యవసర వైద్య సహాయం కోసం ఎప్పుడూ మీ ప్రాంత అత్యవసర అంబులెన్స్ సేవలను నేరుగా సంప్రదించండి.',
    instructionsEn:
      'Submit a written complaint to the Hospital Superintendent or District Medical & Health Officer (DMHO). Note: For active medical emergencies, always contact emergency medical services directly.',
    verifiedDate: '2026-11-26',
    active: true,
  },
  {
    id: 'dir_consumer_env',
    categoryId: 'consumer_environment',
    subcategoryId: 'consumer_complaints',
    state: 'All India',
    departmentNameEn: 'Department of Consumer Affairs / State Pollution Control Board',
    departmentNameTe: 'వినియోగదారుల వ్యవహారాల శాఖ / రాష్ట్ర కాలుష్య నియంత్రణ మండలి (PCB)',
    authorityTitleEn: 'National Consumer Helpline / District Consumer Disputes Redressal Commission / PCB Regional Officer',
    authorityTitleTe: 'జాతీయ వినియోగదారుల హెల్ప్‌లైన్ / జిల్లా వినియోగదారుల ఫోరం / కాలుష్య నియంత్రణ అధికారి',
    grievanceScopeEn: 'Coaching centre fee refund disputes, unfair consumer services, water/air pollution, illegal tree felling, and lake encroachments.',
    grievanceScopeTe: 'కోచింగ్ సెంటర్ ఫీజు రీఫండ్ వివాదాలు, సేవల లోపాలు, నీటి/వాయు కాలుష్యం, అక్రమ చెట్ల నరికివేత మరియు చెరువు ఆక్రమణలు.',
    officialPortalUrl: 'https://consumerhelpline.gov.in',
    officialHelpline: '1915',
    requiredDocuments: [
      'Fee receipt / invoice / written refund request copy',
      'Photographs & locality coordinates (for environmental or lake encroachment reports)',
    ],
    instructionsTe:
      'వినియోగదారుల & కోచింగ్ ఫీజు వివాదాల కోసం జాతీయ వినియోగదారుల పోర్టల్ (consumerhelpline.gov.in / 1915) లో నమోదు చేయండి. పర్యావరణ/చెరువు ఆక్రమణలపై రాష్ట్ర కాలుష్య నియంత్రణ మండలి & జిల్లా కలెక్టర్‌కు ప్రాతినిధ్యం ఇవ్వండి.',
    instructionsEn:
      'For consumer or coaching fee disputes, register on the official National Consumer Helpline (consumerhelpline.gov.in or 1915). For lake encroachment or pollution, submit evidence to the State Pollution Control Board and District Collector.',
    verifiedDate: '2026-11-26',
    active: true,
  },
];
