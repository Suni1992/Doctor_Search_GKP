// Doctor types and Gorakhpur areas. Add a line here to add a new type or area.
// words = what people may type, in English, Hinglish or Hindi.
export const TYPES = {
  general: { en: 'General physician', hi: 'सामान्य चिकित्सक', words: ['general physician', 'physician', 'general', 'medicine', 'fever', 'bukhar', 'cold', 'cough', 'बुखार', 'खांसी', 'सामान्य'] },
  dentist: { en: 'Dentist', hi: 'दांत के डॉक्टर', words: ['dentist', 'dental', 'tooth pain', 'toothache', 'teeth', 'tooth', 'dant', 'daant', 'दांत', 'दाँत', 'दंत'] },
  child: { en: 'Child specialist', hi: 'बच्चों के डॉक्टर', words: ['child specialist', 'pediatrician', 'paediatrician', 'pediatric', 'child', 'children', 'baby', 'bacha', 'bachcha', 'bachon', 'bacchon', 'बच्चा', 'बच्चों', 'बच्चे', 'शिशु'] },
  women: { en: 'Gynaecologist', hi: 'स्त्री रोग विशेषज्ञ', words: ['gynaecologist', 'gynecologist', 'gynae', 'pregnancy', 'women', 'lady', 'mahila', 'महिला', 'स्त्री', 'गर्भावस्था'] },
  skin: { en: 'Skin specialist', hi: 'त्वचा रोग विशेषज्ञ', words: ['skin specialist', 'dermatologist', 'skin', 'hair fall', 'hair', 'pimple', 'acne', 'twacha', 'त्वचा', 'चर्म'] },
  bone: { en: 'Orthopaedic', hi: 'हड्डी के डॉक्टर', words: ['orthopaedic', 'orthopedic', 'ortho', 'bone', 'joint', 'fracture', 'knee', 'haddi', 'ghutna', 'हड्डी', 'घुटना'] },
  heart: { en: 'Heart specialist', hi: 'हृदय रोग विशेषज्ञ', words: ['heart specialist', 'cardiologist', 'heart', 'cardiac', 'dil', 'दिल', 'हृदय'] },
  eye: { en: 'Eye specialist', hi: 'आंखों के डॉक्टर', words: ['eye specialist', 'ophthalmologist', 'eye', 'eyes', 'cataract', 'aankh', 'ankh', 'आंख', 'आँख', 'आंखों'] },
  ent: { en: 'ENT specialist', hi: 'कान, नाक, गला', words: ['ent specialist', 'ent', 'ear', 'nose', 'throat', 'kaan', 'naak', 'gala', 'कान', 'नाक', 'गला'] },
  neuro: { en: 'Neurologist', hi: 'नस और दिमाग', words: ['neurologist', 'neuro', 'brain', 'nerve', 'migraine', 'dimag', 'दिमाग', 'नस'] },
  stomach: { en: 'Stomach specialist', hi: 'पेट के डॉक्टर', words: ['stomach specialist', 'gastroenterologist', 'gastro', 'stomach', 'liver', 'pet dard', 'pet', 'पेट', 'लिवर'] },
  mind: { en: 'Psychiatrist', hi: 'मानसिक रोग विशेषज्ञ', words: ['psychiatrist', 'mental', 'depression', 'anxiety', 'mansik', 'मानसिक'] },
};

// lat/lng are approximate centres, used only for rough "near me" sorting
// when a doctor has no exact map pin.
export const AREAS = {
  golghar: { en: 'Golghar', hi: 'गोलघर', words: ['golghar', 'gol ghar', 'गोलघर'], lat: 26.754, lng: 83.3735 },
  betiahata: { en: 'Betiahata', hi: 'बेतियाहाता', words: ['betiahata', 'betia hata', 'betiyahata', 'बेतियाहाता'], lat: 26.7455, lng: 83.37 },
  'medical-college': { en: 'Medical College Road', hi: 'मेडिकल कॉलेज रोड', words: ['medical college road', 'medical college', 'brd', 'मेडिकल कॉलेज'], lat: 26.813, lng: 83.4 },
  'rapti-nagar': { en: 'Rapti Nagar', hi: 'राप्ती नगर', words: ['rapti nagar', 'raptinagar', 'राप्ती नगर'], lat: 26.793, lng: 83.378 },
  taramandal: { en: 'Taramandal', hi: 'तारामंडल', words: ['taramandal', 'tara mandal', 'तारामंडल'], lat: 26.733, lng: 83.39 },
  asuran: { en: 'Asuran Chowk', hi: 'असुरन चौक', words: ['asuran chowk', 'asuran', 'असुरन'], lat: 26.772, lng: 83.38 },
  mohaddipur: { en: 'Mohaddipur', hi: 'मोहद्दीपुर', words: ['mohaddipur', 'mohadipur', 'मोहद्दीपुर'], lat: 26.748, lng: 83.398 },
  shahpur: { en: 'Shahpur', hi: 'शाहपुर', words: ['shahpur', 'शाहपुर'], lat: 26.775, lng: 83.389 },
  rustampur: { en: 'Rustampur', hi: 'रुस्तमपुर', words: ['rustampur', 'रुस्तमपुर'], lat: 26.735, lng: 83.372 },
  basharatpur: { en: 'Basharatpur', hi: 'बशारतपुर', words: ['basharatpur', 'बशारतपुर'], lat: 26.787, lng: 83.39 },
  gorakhnath: { en: 'Gorakhnath', hi: 'गोरखनाथ', words: ['gorakhnath', 'गोरखनाथ'], lat: 26.774, lng: 83.357 },
  kunraghat: { en: 'Kunraghat', hi: 'कूड़ाघाट', words: ['kunraghat', 'kudaghat', 'कूड़ाघाट'], lat: 26.749, lng: 83.417 },
  other: { en: 'Other area', hi: 'अन्य क्षेत्र', words: [], lat: null, lng: null },
};

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
