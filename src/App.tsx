import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { io } from 'socket.io-client';
import {
  Accessibility, ArrowDown, Check, ChevronDown, HeartHandshake,
  MapPin, MessageCircle, Mic, Navigation, Phone, Plus, Send, ShieldCheck,
  Sun, Moon, Contrast, X, LocateFixed, Users, HandHeart, CircleHelp, Clock3,
} from 'lucide-react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import photo7 from '../image/photo-7.jpeg';
import photo8 from '../image/photo-8.jpeg';
import photo9 from '../image/photo-9.jpeg';
import photo10 from '../image/photo-10.png';
import photo11 from '../image/photo-11.png';
import photo12 from '../image/photo-12.png';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const assetUrl = (filename: string) => `${import.meta.env.BASE_URL}${filename}`;
const utaimPhotos = [photo12, photo11, photo10];
const UTAIM_DONATION_CONTACT = {
  phone: '',
  email: '',
}; // TODO: add verified UTAIM Kébili contact details.
const donationCopy = {
  fr: {
    title: 'Faire un don',
    contact: (association: string) => `Pour donner, contactez directement : ${association}.`,
    unavailable: 'Les coordonnées de l’UTAIM ne sont pas disponibles ici.',
    noPayment: 'Cette page ne traite aucun paiement.',
    note: 'Prototype étudiant : merci de confirmer les informations auprès de l’association.',
    call: 'Appeler',
    email: 'Envoyer un e-mail',
    phone: 'Téléphone',
  },
  en: {
    title: 'Make a donation',
    contact: (association: string) => `To donate, contact ${association} directly.`,
    unavailable: 'UTAIM contact details are not available here.',
    noPayment: 'This page does not process payments.',
    note: 'Student prototype: please confirm the information with the association.',
    call: 'Call',
    email: 'Send an email',
    phone: 'Phone',
  },
  ar: {
    title: 'التبرع',
    contact: (association: string) => `للتبرع، يُرجى التواصل مباشرةً مع ${association}.`,
    unavailable: 'بيانات الاتصال بـ UTAIM غير متوفرة هنا.',
    noPayment: 'هذه الصفحة لا تعالج أي مدفوعات.',
    note: 'نموذج طلابي: يُرجى التأكد من المعلومات لدى الجمعية.',
    call: 'اتصل',
    email: 'إرسال بريد إلكتروني',
    phone: 'الهاتف',
  },
} satisfies Record<Language, {
  title: string;
  contact: (association: string) => string;
  unavailable: string;
  noPayment: string;
  note: string;
  call: string;
  email: string;
  phone: string;
}>;
const demoSlideCopy: Record<Language, { emoji: string; caption: string }[]> = {
  fr: [
    { emoji: '✍️', caption: 'Je décris mon besoin' },
    { emoji: '📍', caption: 'Un voisin proche le voit' },
    { emoji: '🤝', caption: 'Il accepte, on se retrouve' },
  ],
  en: [
    { emoji: '✍️', caption: 'I describe what I need' },
    { emoji: '📍', caption: 'A nearby neighbour sees it' },
    { emoji: '🤝', caption: 'They accept, we meet' },
  ],
  ar: [
    { emoji: '✍️', caption: 'أصف ما أحتاج إليه' },
    { emoji: '📍', caption: 'يراها جار قريب' },
    { emoji: '🤝', caption: 'يقبل ونتقابل' },
  ],
};
const terrainPhotos = [photo9, photo7, photo8];

type Language = 'fr' | 'ar' | 'en';
type Status = 'NEEDS_HELP' | 'HELPER_ON_THE_WAY' | 'HELPED';
type Category = 'mobility' | 'orientation' | 'medical' | 'transport' | 'daily' | 'emergency';
type RequestTab = 'open' | 'inProgress';
type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechRecognitionLike = {
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
};
type HelpRequest = {
  id: string; name: string; phone: string; category: Category; description: string;
  urgency: 'normal' | 'urgent'; status: Status; latitude: number; longitude: number;
  address: string; createdAt: string; city?: string; when?: string; helperName?: string; eta?: number;
};
type Copy = {
  tagline: string; navHelp: string; navAbout: string; navGallery: string; navRequests: string;
  badge: string; heroTitle: string; heroText: string; cta: string; seeMap: string; people: string;
  active: string; helped: string; missionEyebrow: string; missionTitle: string; missionText: string;
  missionPoint1: string; missionPoint2: string; galleryEyebrow: string; galleryTitle: string;
  galleryText: string; galleryPhoto1: string; galleryPhoto2: string; galleryPhoto3: string;
  community: string;
  requestTitle: string; requestText: string; fullName: string;
  phone: string; category: string; description: string; urgency: string; normal: string; urgent: string;
  location: string; locate: string; locationHint: string; publish: string; noRequests: string;
  filterAll: string; map: string; list: string; activeTab: string; helpedTab: string;
  needs: string; onWay: string; resolved: string; call: string; whatsapp: string; directions: string;
  arrive: string; resolve: string; release: string; confirmation: string; confirmText: string;
  confirmCode: string; codePlaceholder: string; verify: string; close: string; helperName: string;
  eta: string; minutes: string; volunteerModal: string; send: string; gpsDenied: string;
  gpsReady: string; addressLoading: string; speechUnsupported: string; speaking: string;
  phoneInvalid: string; required: string; requestSent: string; requestError: string; codeError: string;
  codeSuccess: string; noPhoto: string; accessibility: string; light: string; dark: string;
  contrast: string; font: string; howWorks: string; howStep1: string; howStep2: string;
  howStep3: string; notice: string; requestPrivacy: string; alreadyHelped: string; filters: string; allCategories: string;
  owned: string; ownResolved: string; volunteerError: string; geolocationError: string;
  mapPinHint: string; urgentLabel: string; needType: string; requiredFields: string; fromYou: string; results: string;
  decreaseFont: string; resetFont: string; increaseFont: string; microphone: string;
  languageSwitch: string;
  storageWarning: string;
  volunteerAction: string;
  heroCardDescription: string;
  openRequests: string;
  inProgress: string;
  resolvedStat: string;
  city: string;
  when: string;
  cityPlaceholder: string;
  whenPlaceholder: string;
  urgentOnly: string;
  allUrgencies: string;
  openTab: string;
  inProgressTab: string;
};
const copy: Record<Language, Copy> = {
  fr: {
    tagline: 'L’entraide qui nous rapproche', navHelp: 'Demander de l’aide', navAbout: 'Notre mission',
    navGallery: 'La communauté', navRequests: 'Les demandes', badge: 'Ensemble, plus forts',
    heroTitle: 'Personne ne devrait traverser une difficulté seul·e.', heroText: 'Un coup de main, tout près de vous. Next Gen met en lien les personnes qui ont besoin d’aide et celles qui peuvent en offrir, partout en Tunisie.',
    cta: 'Demander de l’aide', seeMap: 'Voir les demandes', people: 'Une communauté qui veille les uns sur les autres',
    active: 'demandes', helped: 'personnes aidées', missionEyebrow: 'NOTRE ENGAGEMENT', results: 'résultats',
    missionTitle: 'Chaque personne mérite une main tendue.', missionText: 'NEXT GEN est une plateforme d’entraide imaginée avec et pour les personnes en situation de handicap. Parce que demander de l’aide devrait être simple, digne et sûr.',
    missionPoint1: 'Une aide locale, humaine et rapide.', missionPoint2: 'Conçue pour être accessible à toutes et tous.',
    galleryEyebrow: 'TERRAIN', galleryTitle: 'L’entraide en action.',
    galleryText: 'Chaque geste compte. Rejoignez celles et ceux qui font de leur quartier un lieu plus accueillant.',
    galleryPhoto1: 'Des cœurs, des mots doux, des sourires.',
    galleryPhoto2: 'Messages et empreintes, créés ensemble.',
    galleryPhoto3: 'L’équipe Next Gen à l’ARIM Sousse.',
    community: 'Une communauté attentive', requestTitle: 'De quoi avez-vous besoin ?', requestText: 'Décrivez votre besoin. Une personne de votre quartier pourra vous répondre.',
    fullName: 'Nom complet', phone: 'Numéro de téléphone', category: 'Type d’aide', description: 'Description du besoin',
    urgency: 'Niveau d’urgence', normal: 'Normal', urgent: 'Urgent', location: 'Votre position',
    locate: 'Partager ma position', locationHint: 'Touchez la carte pour placer votre position (approximative).',
    publish: 'Publier ma demande', noRequests: 'Aucune demande pour le moment. Votre communauté reste là.',
    filterAll: 'Toutes', map: 'Carte', list: 'Liste', activeTab: 'Ouvertes', helpedTab: 'En cours',
    needs: 'Besoin d’aide', onWay: 'Un volontaire est en route', resolved: 'Déjà aidé',
    call: 'Appeler', whatsapp: 'WhatsApp', directions: 'Itinéraire', arrive: 'J’arrive pour aider',
    resolve: 'Déjà aidé — Problème résolu', release: 'Annuler mon aide', confirmation: 'Code de confirmation',
    confirmText: 'Gardez ce code : il vous permettra de confirmer que vous avez reçu de l’aide, même depuis un autre appareil.',
    confirmCode: 'Code à 4 chiffres', codePlaceholder: 'Ex. 4821', verify: 'Confirmer la résolution',
    close: 'Fermer', helperName: 'Votre prénom', eta: 'Dans combien de minutes ?', minutes: 'minutes',
    volunteerModal: 'Proposer mon aide', send: 'Confirmer et prévenir', gpsDenied: 'Position non partagée. Vous pouvez placer le repère manuellement.',
    gpsReady: 'Position ajoutée à votre demande.', addressLoading: 'Recherche de l’adresse…',
    speechUnsupported: 'La saisie vocale n’est pas disponible dans ce navigateur.',
    speaking: 'Écoute en cours… appuyez pour arrêter', phoneInvalid: 'Entrez un numéro de téléphone valide.',
    required: 'Veuillez remplir ce champ.', requestSent: 'Votre demande est publiée. Voici votre code de confirmation :',
    requestError: 'Impossible de publier la demande. Vérifiez votre connexion et réessayez.',
    codeError: 'Ce code ne correspond pas à cette demande.', codeSuccess: 'Merci, votre demande est marquée comme résolue.',
    noPhoto: 'Un geste solidaire peut tout changer.', accessibility: 'Accessibilité', light: 'Mode clair',
    dark: 'Mode sombre', contrast: 'Contraste élevé', font: 'Taille du texte', howWorks: 'Comment ça marche ?',
    howStep1: 'Décrivez votre besoin et partagez votre position.', howStep2: 'Une personne proche se propose de vous aider.',
    howStep3: 'Retrouvez-vous, puis marquez la demande comme terminée.', notice: 'Votre numéro n’est donné qu’à la personne qui accepte.',
    requestPrivacy: 'Votre numéro et votre position précise ne sont montrés qu’à la personne qui accepte votre demande. La carte publique reste approximative. Seul votre prénom est affiché.',
    alreadyHelped: 'Cette personne a déjà reçu de l’aide — aucune action supplémentaire n’est nécessaire.',
    filters: 'Filtres', allCategories: 'Tous les types', owned: 'Ma demande', ownResolved: 'J’ai reçu de l’aide',
    volunteerError: 'Impossible de mettre à jour le statut. Réessayez.', geolocationError: 'La localisation n’a pas pu être obtenue.',
    mapPinHint: 'Touchez la carte pour placer votre position (approximative).',
    urgentLabel: 'URGENT', needType: 'Besoin', requiredFields: 'Les champs marqués d’un astérisque sont obligatoires.', fromYou: 'de vous',
    decreaseFont: 'Réduire la taille du texte', resetFont: 'Taille du texte par défaut', increaseFont: 'Augmenter la taille du texte', microphone: 'Saisie vocale',
    languageSwitch: 'Choisir la langue',
    storageWarning: 'Le code ne peut pas être enregistré sur cet appareil. Conservez-le en lieu sûr.',
    volunteerAction: 'Action bénévole',
    heroCardDescription: 'Des jeunes de toute la Tunisie construisent un avenir plus solidaire.',
    openRequests: 'demandes ouvertes',
    inProgress: 'En cours',
    resolvedStat: 'terminées',
    city: 'Ville', when: 'Quand ?', cityPlaceholder: 'Votre ville, ex. Mahdia',
    whenPlaceholder: 'Cet après-midi', urgentOnly: 'Urgent', allUrgencies: 'Toutes urgences',
    openTab: 'Ouvertes', inProgressTab: 'En cours',
  },
  en: {
    tagline: 'Helping hands bring us closer', navHelp: 'Ask for help', navAbout: 'Our mission',
    navGallery: 'Our community', navRequests: 'Requests', badge: 'STRONGER, TOGETHER',
    heroTitle: 'No one should face a difficult moment alone.', heroText: 'A helping hand, close by. NEXT GEN connects people who need assistance with people ready to help, across Tunisia.',
    cta: 'Ask for help', seeMap: 'See requests', people: 'A community looking out for each other',
    active: 'active requests', helped: 'people helped', missionEyebrow: 'OUR COMMITMENT', results: 'results',
    missionTitle: 'Everyone deserves a helping hand.', missionText: 'NEXT GEN is a community support platform designed with and for people with disabilities. Asking for help should be simple, dignified and safe.',
    missionPoint1: 'Local, human and timely support.', missionPoint2: 'Designed to be accessible to everyone.',
    galleryEyebrow: 'ON THE GROUND', galleryTitle: 'Helping in action.',
    galleryText: 'Every gesture matters. Join the people making their neighbourhood more welcoming.',
    galleryPhoto1: 'Hearts, kind words and smiles.',
    galleryPhoto2: 'Messages and handprints, created together.',
    galleryPhoto3: 'The Next Gen team at ARIM Sousse.',
    community: 'A caring community', requestTitle: 'What do you need help with?', requestText: 'Tell us what you need. Someone in your neighbourhood can reach out.',
    fullName: 'Full name', phone: 'Phone number', category: 'Type of help', description: 'Describe the problem',
    urgency: 'Urgency', normal: 'Normal', urgent: 'Urgent', location: 'Your location',
    locate: 'Share my current location', locationHint: 'Move the pin on the map to adjust your location.',
    publish: 'Publish my request', noRequests: 'No requests right now. Your community is here for you.',
    filterAll: 'All', map: 'Map', list: 'List', activeTab: 'In progress', helpedTab: 'Helped',
    needs: 'Needs help', onWay: 'A volunteer is on the way', resolved: 'Helped',
    call: 'Call', whatsapp: 'WhatsApp', directions: 'Directions', arrive: 'I’m on my way',
    resolve: 'Mark as helped — Resolved', release: 'Cancel my help', confirmation: 'Confirmation code',
    confirmText: 'Keep this code. You can use it to confirm you received help, even from another device.',
    confirmCode: '4-digit code', codePlaceholder: 'e.g. 4821', verify: 'Confirm resolution',
    close: 'Close', helperName: 'Your first name', eta: 'Arrival in how many minutes?', minutes: 'minutes',
    volunteerModal: 'Offer to help', send: 'Confirm and notify', gpsDenied: 'Location not shared. You can place the pin manually.',
    gpsReady: 'Location added to your request.', addressLoading: 'Finding address…',
    speechUnsupported: 'Voice input is not available in this browser.',
    speaking: 'Listening… tap to stop', phoneInvalid: 'Enter a valid phone number.',
    required: 'This field is required.', requestSent: 'Your request is published. Your confirmation code is:',
    requestError: 'Could not publish the request. Check your connection and try again.',
    codeError: 'That code does not match this request.', codeSuccess: 'Thank you. Your request is resolved.',
    noPhoto: 'A caring gesture can change everything.', accessibility: 'Accessibility', light: 'Light mode',
    dark: 'Dark mode', contrast: 'High contrast', font: 'Text size', howWorks: 'How it works',
    howStep1: 'Describe what you need and share your location.', howStep2: 'Someone nearby offers to help.',
    howStep3: 'Meet up, then mark the request as complete.', notice: 'Your phone number is shared only with the person who accepts.',
    requestPrivacy: 'Your phone number and precise location are shown only to the person who accepts your request. The public map stays approximate. Only your first name is displayed.',
    alreadyHelped: 'This person has already received help — no further action is needed.',
    filters: 'Filters', allCategories: 'All types', owned: 'My request', ownResolved: 'I received help',
    volunteerError: 'Could not update the status. Please try again.', geolocationError: 'Could not get your location.',
    mapPinHint: 'Tap the map or drag the pin to adjust your location.',
    urgentLabel: 'URGENT', needType: 'Need', requiredFields: 'Fields marked with an asterisk are required.', fromYou: 'from you',
    decreaseFont: 'Decrease text size', resetFont: 'Reset text size', increaseFont: 'Increase text size', microphone: 'Voice input',
    languageSwitch: 'Choose language',
    storageWarning: 'This device could not save your code. Keep it somewhere safe.',
    volunteerAction: 'Volunteer action',
    heroCardDescription: 'Young people in Sidi Bouzid, Kairouan, Gafsa and across Tunisia are building a more caring future.',
    openRequests: 'Open requests',
    inProgress: 'In progress',
    resolvedStat: 'Resolved',
    city: 'City', when: 'When?', cityPlaceholder: 'Your city, e.g. Mahdia',
    whenPlaceholder: 'This afternoon', urgentOnly: 'Urgent', allUrgencies: 'All urgencies',
    openTab: 'Open', inProgressTab: 'In progress',
  },
  ar: {
    tagline: 'أيادٍ متضامنة تقرّبنا', navHelp: 'اطلب المساعدة', navAbout: 'رسالتنا',
    navGallery: 'مجتمعنا', navRequests: 'الطلبات', badge: 'معًا أقوى',
    heroTitle: 'لا ينبغي لأحد أن يواجه الصعوبات وحده.', heroText: 'يدٌ تمتد إليك بالقرب منك. تربط NEXT GEN بين من يحتاج إلى المساعدة ومن يستطيع تقديمها في أنحاء تونس.',
    cta: 'اطلب المساعدة', seeMap: 'عرض الطلبات', people: 'مجتمع يهتم أفراده ببعضهم',
    active: 'طلبات نشطة', helped: 'أشخاص تلقوا المساعدة', missionEyebrow: 'التزامنا', results: 'نتائج',
    missionTitle: 'لكل شخص الحق في يدٍ تمدّ له.', missionText: 'NEXT GEN منصة مجتمعية صُممت مع الأشخاص ذوي الإعاقة ومن أجلهم. طلب المساعدة يجب أن يكون بسيطًا وكريمًا وآمنًا.',
    missionPoint1: 'مساعدة محلية وإنسانية وسريعة.', missionPoint2: 'مصممة لتكون متاحة للجميع.',
    galleryEyebrow: 'على أرض الواقع', galleryTitle: 'التكافل في العمل.',
    galleryText: 'كل مبادرة مهمة. انضموا إلى من يجعلون أحياءهم أكثر ترحيبًا.',
    galleryPhoto1: 'قلوب وكلمات لطيفة وابتسامات.',
    galleryPhoto2: 'رسائل وبصمات صنعناها معًا.',
    galleryPhoto3: 'فريق Next Gen في ARIM سوسة.',
    community: 'مجتمع يهتم بالجميع', requestTitle: 'ما المساعدة التي تحتاجها؟', requestText: 'اشرح ما تحتاج إليه. يمكن لشخص من حيّك التواصل معك.',
    fullName: 'الاسم الكامل', phone: 'رقم الهاتف', category: 'نوع المساعدة', description: 'اشرح المشكلة',
    urgency: 'درجة الاستعجال', normal: 'عادي', urgent: 'عاجل', location: 'موقعك',
    locate: 'مشاركة موقعي الحالي', locationHint: 'يمكنك تحريك العلامة على الخريطة لضبط موقعك.',
    publish: 'نشر طلبي', noRequests: 'لا توجد طلبات الآن. مجتمعك هنا من أجلك.',
    filterAll: 'الكل', map: 'الخريطة', list: 'القائمة', activeTab: 'قيد المتابعة', helpedTab: 'تمت المساعدة',
    needs: 'بحاجة إلى مساعدة', onWay: 'متطوع في الطريق', resolved: 'تمت المساعدة',
    call: 'اتصال', whatsapp: 'واتساب', directions: 'الاتجاهات', arrive: 'أنا في الطريق للمساعدة',
    resolve: 'تمت المساعدة — حُلّت المشكلة', release: 'إلغاء المساعدة', confirmation: 'رمز التأكيد',
    confirmText: 'احتفظ بهذا الرمز لتأكيد حصولك على المساعدة، حتى من جهاز آخر.',
    confirmCode: 'رمز من 4 أرقام', codePlaceholder: 'مثال 4821', verify: 'تأكيد الحل',
    close: 'إغلاق', helperName: 'اسمك الأول', eta: 'بعد كم دقيقة ستصل؟', minutes: 'دقيقة',
    volunteerModal: 'تقديم المساعدة', send: 'تأكيد وإشعار', gpsDenied: 'لم تتم مشاركة الموقع. يمكنك وضع العلامة يدويًا.',
    gpsReady: 'تمت إضافة الموقع إلى طلبك.', addressLoading: 'جارٍ البحث عن العنوان…',
    speechUnsupported: 'الإدخال الصوتي غير متاح في هذا المتصفح.',
    speaking: 'جارٍ الاستماع… اضغط للإيقاف', phoneInvalid: 'أدخل رقم هاتف صحيحًا.',
    required: 'هذا الحقل مطلوب.', requestSent: 'تم نشر طلبك. رمز التأكيد الخاص بك:',
    requestError: 'تعذر نشر الطلب. تحقق من الاتصال وحاول مجددًا.',
    codeError: 'الرمز لا يطابق هذا الطلب.', codeSuccess: 'شكرًا لك، تم حل طلبك.',
    noPhoto: 'مبادرة تضامنية قد تغيّر كل شيء.', accessibility: 'إمكانية الوصول', light: 'الوضع الفاتح',
    dark: 'الوضع الداكن', contrast: 'تباين مرتفع', font: 'حجم النص', howWorks: 'كيف يعمل؟',
    howStep1: 'اشرح ما تحتاج إليه وشارك موقعك.', howStep2: 'يعرض شخص قريب المساعدة.',
    howStep3: 'التقوا، ثم حددوا الطلب على أنه مكتمل.', notice: 'لا يُعطى رقم هاتفك إلا للشخص الذي يقبل الطلب.',
    requestPrivacy: 'لا يظهر رقم هاتفك وموقعك الدقيق إلا للشخص الذي يقبل طلبك. تبقى الخريطة العامة تقريبية. يظهر اسمك الأول فقط.',
    alreadyHelped: 'تلقى هذا الشخص المساعدة بالفعل — لا حاجة إلى أي إجراء آخر.',
    filters: 'التصفية', allCategories: 'كل الأنواع', owned: 'طلبي', ownResolved: 'تلقيت المساعدة',
    volunteerError: 'تعذر تحديث الحالة. حاول مجددًا.', geolocationError: 'تعذر تحديد موقعك.',
    mapPinHint: 'المس الخريطة أو اسحب العلامة لتعديل موقعك.',
    urgentLabel: 'عاجل', needType: 'الحاجة', requiredFields: 'الحقول التي تحمل نجمة مطلوبة.', fromYou: 'منك',
    decreaseFont: 'تصغير حجم النص', resetFont: 'الحجم الافتراضي للنص', increaseFont: 'تكبير حجم النص', microphone: 'الإدخال الصوتي',
    languageSwitch: 'اختيار اللغة',
    storageWarning: 'تعذر حفظ الرمز على هذا الجهاز. احتفظ به في مكان آمن.',
    volunteerAction: 'مبادرة تطوعية',
    heroCardDescription: 'شباب سيدي بوزيد والقيروان وقفصة ومختلف أنحاء تونس يبنون مستقبلًا أكثر تضامنًا.',
    openRequests: 'طلبات مفتوحة',
    inProgress: 'قيد المتابعة',
    resolvedStat: 'تم حلها',
    city: 'المدينة', when: 'متى؟', cityPlaceholder: 'مدينتك، مثل المهدية',
    whenPlaceholder: 'بعد ظهر اليوم', urgentOnly: 'عاجل', allUrgencies: 'كل درجات الاستعجال',
    openTab: 'مفتوحة', inProgressTab: 'قيد المتابعة',
  },
};

type Editorial = {
  navRequests: string; navHow: string; navArim: string; navStory: string; donate: string;
  arimEyebrow: string; arimTitle: string; arimText: string; utaimEyebrow: string; utaimTitle: string;
  utaimText: string; utaimPhotos: string[]; demoEyebrow: string; demoTitle: string;
  demoSteps: string[]; impactEyebrow: string; impactTitle: string; impactLabels: string[];
  storyEyebrow: string; storyTitle: string; storyMilestones: Array<[string, string]>;
  teamEyebrow: string; teamTitle: string; teamText: string;
  faqTitle: string; faq: Array<[string, string]>;
};
const editorial: Record<Language, Editorial> = {
  fr: {
    navRequests: 'Demandes', navHow: 'Comment ça marche', navArim: 'ARIM', navStory: 'Notre histoire',
    donate: 'Faire un don', arimEyebrow: 'Notre engagement', arimTitle: 'Chaque personne mérite une main tendue.',
    arimText: 'Next Gen est une plateforme d’entraide imaginée avec et pour les personnes en situation de handicap. Parce que demander de l’aide devrait être simple, digne et sûr.',
    utaimEyebrow: 'Notre second partenaire', utaimTitle: 'UTAIM Kébili : un centre qui a besoin de nous.',
    utaimText: 'Nous avons aussi visité le centre d’éducation spécialisée de l’UTAIM, à Kébili. Comparé à l’ARIM, il a besoin de beaucoup de rénovations et de dons pour offrir un cadre meilleur aux enfants et aux jeunes qu’il accueille.',
    utaimPhotos: ['Centre d’éducation spécialisée, UTAIM Kébili.', 'La cour du centre, à aménager.', 'Le minibus du centre, à remettre en état.'],
    demoEyebrow: 'Démo', demoTitle: 'Next Gen en 30 secondes',
    demoSteps: ['Je décris mon besoin, un voisin proche le voit sur la carte, il accepte, et nous nous retrouvons.', 'Votre demande apparaît près de vous : seul votre prénom et une position approximative sont publics.', 'Un voisin accepte de vous aider. Vous vous contactez et convenez d’un rendez-vous.'],
    impactEyebrow: 'L’impact, en direct', impactTitle: 'Chiffres réels, issus de la plateforme.',
    impactLabels: ['demandes publiées', 'en attente d’aide', 'aides terminées', 'associations partenaires', 'langues'],
    storyEyebrow: 'ARIM · NEXT GEN', storyTitle: 'Notre histoire',
    storyMilestones: [
      ['Le défi', 'Notre groupe choisit un projet de développement durable autour du handicap.'],
      ['Les rencontres', 'Nous rencontrons l’ARIM Sousse, puis l’UTAIM Kébili, et les personnes qu’elles accompagnent.'],
      ['Les mots doux', 'Cœurs, messages et empreintes : nous créons ensemble.'],
      ['L’idée', 'Un constat simple : demander de l’aide doit être facile. Next Gen naît.'],
      ['La plateforme', 'Nous construisons le site en trois langues, avec carte et accessibilité.'],
      ['5 décembre', 'Présentation du projet.'],
    ],
    teamEyebrow: 'FSEGMA', teamTitle: 'L’équipe', teamText: 'Des étudiantes et étudiants de la FSEGMA, unis par un même projet.',
    faqTitle: 'Questions fréquentes',
    faq: [
      ['Est-ce gratuit ?', 'Oui. Next Gen est gratuit, que vous demandiez ou que vous offriez de l’aide.'],
      ['Mon numéro est-il public ?', 'Non. Il n’est montré qu’à la personne qui accepte votre demande.'],
      ['Qui peut aider ?', 'Toute personne disponible près de chez vous : voisins, étudiants, bénévoles.'],
      ['Et en cas d’urgence ?', 'Next Gen n’est pas un service d’urgence. En cas d’urgence médicale en Tunisie, appelez le 190.'],
    ],
  },
  en: {
    navRequests: 'Requests', navHow: 'How it works', navArim: 'ARIM', navStory: 'Our story',
    donate: 'Make a donation', arimEyebrow: 'Our commitment', arimTitle: 'Everyone deserves a helping hand.',
    arimText: 'Next Gen is a community-support platform imagined with and for people with disabilities. Asking for help should be simple, dignified and safe.',
    utaimEyebrow: 'Our second partner', utaimTitle: 'UTAIM Kébili: a centre that needs our support.',
    utaimText: 'We also visited the UTAIM special-education centre in Kébili. Compared with ARIM, it needs renovations and donations to provide a better environment for the children and young people it welcomes.',
    utaimPhotos: ['UTAIM special-education centre in Kébili.', 'The centre courtyard, ready to be improved.', 'The centre minibus, in need of repair.'],
    demoEyebrow: 'Demo', demoTitle: 'Next Gen in 30 seconds',
    demoSteps: ['I describe what I need, a nearby neighbour sees it on the map, offers help, and we meet.', 'Your request appears nearby: only your first name and an approximate location are public.', 'A neighbour offers to help. You connect and arrange a meeting.'],
    impactEyebrow: 'Our impact, live', impactTitle: 'Real numbers from the platform.',
    impactLabels: ['requests published', 'waiting for help', 'requests resolved', 'partner associations', 'languages'],
    storyEyebrow: 'ARIM · NEXT GEN', storyTitle: 'Our story',
    storyMilestones: [
      ['The challenge', 'Our group chooses a sustainable-development project focused on disability.'],
      ['The visits', 'We meet ARIM Sousse, then UTAIM Kébili, and the people they support.'],
      ['Kind messages', 'Hearts, messages and handprints: we create together.'],
      ['The idea', 'One simple insight: asking for help should be easy. Next Gen is born.'],
      ['The platform', 'We build an accessible website in three languages, with a map.'],
      ['5 December', 'Project presentation.'],
    ],
    teamEyebrow: 'FSEGMA', teamTitle: 'The team', teamText: 'FSEGMA students, united by one shared project.',
    faqTitle: 'Frequently asked questions',
    faq: [
      ['Is it free?', 'Yes. The platform is free to ask for help and to offer a helping hand.'],
      ['Is my phone number public?', 'Your number is shared only with the person who accepts your request.'],
      ['Who can help?', 'Anyone in your neighbourhood who wants to offer respectful, suitable help.'],
      ['What if it is an emergency?', 'For a medical emergency or immediate danger, contact the emergency services directly.'],
    ],
  },
  ar: {
    navRequests: 'الطلبات', navHow: 'كيف تعمل', navArim: 'ARIM', navStory: 'قصتنا',
    donate: 'تبرع', arimEyebrow: 'التزامنا', arimTitle: 'لكل شخص الحق في يدٍ تمدّ له.',
    arimText: 'Next Gen منصة للتكافل صُممت مع الأشخاص ذوي الإعاقة ومن أجلهم. طلب المساعدة يجب أن يكون بسيطًا وكريمًا وآمنًا.',
    utaimEyebrow: 'شريكنا الثاني', utaimTitle: 'UTAIM قبلي: مركز يحتاج إلى دعمنا.',
    utaimText: 'زرنا أيضًا مركز التربية المختصة التابع لـ UTAIM في قبلي. يحتاج المركز إلى الترميم والتبرعات لتوفير بيئة أفضل للأطفال والشباب الذين يستقبلهم.',
    utaimPhotos: ['مركز التربية المختصة UTAIM في قبلي.', 'ساحة المركز بحاجة إلى التهيئة.', 'حافلة المركز بحاجة إلى الإصلاح.'],
    demoEyebrow: 'تجربة', demoTitle: 'Next Gen في 30 ثانية',
    demoSteps: ['أشرح حاجتي، فيراها جار قريب على الخريطة، ويعرض المساعدة، ثم نلتقي.', 'يظهر طلبك بالقرب منك: اسمك الأول وموقع تقريبي فقط للعموم.', 'يعرض أحد الجيران المساعدة، وتتواصلان لتحديد موعد.'],
    impactEyebrow: 'أثرنا مباشرة', impactTitle: 'أرقام حقيقية من المنصة.',
    impactLabels: ['طلبات منشورة', 'بانتظار المساعدة', 'طلبات تم حلها', 'جمعيات شريكة', 'لغات'],
    storyEyebrow: 'ARIM · NEXT GEN', storyTitle: 'قصتنا',
    storyMilestones: [
      ['التحدي', 'اختارت مجموعتنا مشروعًا للتنمية المستدامة حول الإعاقة.'],
      ['اللقاءات', 'زرنا ARIM سوسة ثم UTAIM قبلي والتقينا بالأشخاص الذين يرافقونهم.'],
      ['كلمات لطيفة', 'قلوب ورسائل وبصمات: صنعناها معًا.'],
      ['الفكرة', 'فكرة بسيطة: يجب أن يكون طلب المساعدة سهلًا. ومن هنا بدأت Next Gen.'],
      ['المنصة', 'أنشأنا موقعًا متاحًا بثلاث لغات مع خريطة.'],
      ['5 ديسمبر', 'عرض المشروع.'],
    ],
    teamEyebrow: 'FSEGMA', teamTitle: 'الفريق', teamText: 'طلاب وطالبات من FSEGMA يجمعهم مشروع واحد.',
    faqTitle: 'الأسئلة الشائعة',
    faq: [
      ['هل الخدمة مجانية؟', 'نعم، استخدام المنصة لطلب المساعدة أو تقديمها مجاني.'],
      ['هل رقم هاتفي ظاهر للعموم؟', 'لا، لا يُشارك رقمك إلا مع الشخص الذي يقبل طلبك.'],
      ['من يمكنه تقديم المساعدة؟', 'أي شخص من حيّك يرغب في تقديم مساعدة مناسبة وبكل احترام.'],
      ['ماذا أفعل في حالة الطوارئ؟', 'في حالة طبية طارئة أو خطر مباشر، اتصل بخدمات الطوارئ مباشرة.'],
    ],
  },
};

const categories: Category[] = ['medical', 'mobility', 'daily', 'transport', 'orientation', 'emergency'];
const categoryIcon: Record<Category, typeof Accessibility> = {
  mobility: Users, orientation: Accessibility, medical: HeartHandshake,
  transport: Navigation, daily: HandHeart, emergency: CircleHelp,
};
const categoryName: Record<Category, Record<Language, string>> = {
  medical: { fr: 'Médicaments', en: 'Medication', ar: 'أدوية' },
  mobility: { fr: 'Courses', en: 'Groceries', ar: 'مشتريات' },
  daily: { fr: 'Tâches ménagères', en: 'Housework', ar: 'أعمال منزلية' },
  transport: { fr: 'Transport', en: 'Transport', ar: 'نقل' },
  orientation: { fr: 'Compagnie', en: 'Companionship', ar: 'مرافقة' },
  emergency: { fr: 'Autre', en: 'Other', ar: 'أخرى' },
};
const tunisCenter: [number, number] = [36.8065, 10.1815];
const blankForm = { name: '', phone: '', category: 'daily' as Category, description: '', urgency: 'normal' as 'normal' | 'urgent' };
const pinIcon = (status: Status, isOwn = false) => L.divIcon({
  className: 'request-pin-wrap',
  html: `<span class="request-pin ${status === 'HELPER_ON_THE_WAY' ? 'pin-blue' : 'pin-pink'} ${isOwn ? 'pin-own' : ''}"><span></span></span>`,
  iconSize: [30, 30], iconAnchor: [15, 15],
});
const userPin = L.divIcon({
  className: 'request-pin-wrap',
  html: '<span class="request-pin pin-user"><span></span></span>',
  iconSize: [30, 30], iconAnchor: [15, 15],
});
function MapResize({ active }: { active: boolean }) {
  const map = useMap();
  useEffect(() => { if (active) window.setTimeout(() => map.invalidateSize(), 120); }, [active, map]);
  return null;
}
function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const deltaLat = radians(lat2 - lat1);
  const deltaLon = radians(lon2 - lon1);
  const value = Math.min(1, Math.max(0, Math.sin(deltaLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(deltaLon / 2) ** 2));
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}
function MapClick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (event) => onPick(event.latlng.lat, event.latlng.lng) });
  return null;
}
function RecenterMap({ position }: { position: [number, number] }) {
  const map = useMap();
  useEffect(() => { map.setView(position, map.getZoom()); }, [map, position]);
  return null;
}
function formatTime(dateString: string, lang: Language) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(dateString).getTime()) / 60000));
  if (minutes < 1) return lang === 'ar' ? 'الآن' : lang === 'en' ? 'Just now' : 'À l’instant';
  if (minutes < 60) return lang === 'ar' ? `قبل ${minutes} د` : lang === 'en' ? `${minutes} min ago` : `Il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return lang === 'ar' ? `قبل ${hours} س` : lang === 'en' ? `${hours} hr ago` : `Il y a ${hours} h`;
}
function App() {
  const [language, setLanguage] = useState<Language>('fr');
  const [theme, setTheme] = useState<'light' | 'dark' | 'contrast'>('light');
  const [fontSize, setFontSize] = useState(1);
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [form, setForm] = useState(blankForm);
  const [city, setCity] = useState('');
  const [when, setWhen] = useState('');
  const [position, setPosition] = useState<[number, number]>(tunisCenter);
  const [hasLocation, setHasLocation] = useState(false);
  const [address, setAddress] = useState('');
  const [locationMessage, setLocationMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [cityFilter, setCityFilter] = useState('');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [tab, setTab] = useState<RequestTab>('open');
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [modal, setModal] = useState<{ type: 'code' | 'volunteer' | 'success' | 'donation'; request?: HelpRequest; code?: string } | null>(null);
  const [donationAssociation, setDonationAssociation] = useState<'arim' | 'utaim'>('arim');
  const [codeInput, setCodeInput] = useState('');
  const [helperName, setHelperName] = useState('');
  const [eta, setEta] = useState('10');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [apiOnline, setApiOnline] = useState(true);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const t = copy[language];
  const e = editorial[language];
  const d = donationCopy[language];
  const demoSlides = demoSlideCopy[language];
  const [demoStep, setDemoStep] = useState(0);
  const [demoPlaying, setDemoPlaying] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const ownedIds = useMemo(() => {
    try { return new Set<string>(JSON.parse(localStorage.getItem('nextgen-owned') || '[]')); }
    catch (reason) {
      console.error('Unable to read local request ownership', reason);
      return new Set<string>();
    }
  }, [modal]);
  const activeRequests = useMemo(() => requests.filter((request) => request.status !== 'HELPED'), [requests]);
  const filteredRequests = useMemo(() => {
    return requests.filter((request) => (tab === 'open' ? request.status === 'NEEDS_HELP' : request.status === 'HELPER_ON_THE_WAY')
      && (filter === 'all' || request.category === filter)
      && (!cityFilter.trim() || (request.city || request.address).toLocaleLowerCase().includes(cityFilter.trim().toLocaleLowerCase()))
      && (!urgentOnly || request.urgency === 'urgent'))
      .sort((a, b) => Number(b.urgency === 'urgent') - Number(a.urgency === 'urgent') || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [cityFilter, filter, requests, tab, urgentOnly]);
  useEffect(() => {
    if (!demoPlaying || reducedMotion) return;
    const timer = window.setInterval(() => setDemoStep((step) => (step + 1) % e.demoSteps.length), 7000);
    return () => window.clearInterval(timer);
  }, [demoPlaying, e.demoSteps.length, reducedMotion]);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => {
      setReducedMotion(preference.matches);
      setDemoPlaying(!preference.matches);
    };
    updatePreference();
    preference.addEventListener('change', updatePreference);
    return () => preference.removeEventListener('change', updatePreference);
  }, []);
  useEffect(() => {
    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(scrollable > 0 ? Math.min(100, Math.max(0, window.scrollY / scrollable * 100)) : 0);
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);
  const refreshRequests = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/requests`);
      if (!response.ok) throw new Error(`Request list failed: ${response.status}`);
      setRequests(await response.json() as HelpRequest[]);
      setApiOnline(true);
    } catch (reason) {
      console.error('Unable to load help requests', reason);
      setApiOnline(false);
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty('--font-scale', String(fontSize));
  }, [fontSize, language, theme]);
  useEffect(() => {
    if (!modal) return;
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    const focusable = dialog?.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])');
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    focusable?.[0]?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setModal(null);
      if (event.key !== 'Tab' || !focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [modal]);
  useEffect(() => {
    void refreshRequests();
    const socket = io(API_BASE_URL || undefined, { transports: ['websocket', 'polling'] });
    socket.on('requests:changed', (next: HelpRequest[]) => { setRequests(next); setApiOnline(true); });
    socket.on('connect_error', () => setApiOnline(false));
    socket.on('connect', () => {
      setApiOnline(true);
      void refreshRequests();
    });
    return () => { socket.disconnect(); };
  }, [refreshRequests]);
  useEffect(() => {
    if (!navigator.geolocation) { setLocationMessage(t.geolocationError); return; }
    navigator.geolocation.getCurrentPosition(
      (result) => { setHasLocation(true); setPosition([result.coords.latitude, result.coords.longitude]); void reverseGeocode(result.coords.latitude, result.coords.longitude); },
      () => setLocationMessage(t.gpsDenied),
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 },
    );
    // The form's location button remains available if permission is denied.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const speechWindow = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const instance = new SpeechRecognition();
    instance.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setForm((current) => ({ ...current, description: `${current.description}${current.description ? ' ' : ''}${transcript}` }));
    };
    instance.onend = () => setListening(false);
    recognition.current = instance;
  }, []);
  async function reverseGeocode(lat: number, lng: number) {
    setLocationMessage(t.addressLoading);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=${language}`);
      if (!response.ok) throw new Error(`Geocoding failed: ${response.status}`);
      const result = await response.json() as { display_name?: string };
      setAddress(result.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setLocationMessage(t.gpsReady);
    } catch (reason) {
      console.error('Reverse geocoding failed', reason);
      setAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setLocationMessage(t.geolocationError);
    }
  }
  function choosePosition(lat: number, lng: number) {
    setHasLocation(true);
    setPosition([lat, lng]);
    void reverseGeocode(lat, lng);
  }
  function useCurrentLocation() {
    if (!navigator.geolocation) { setLocationMessage(t.geolocationError); return; }
    setLocationMessage(t.addressLoading);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => choosePosition(coords.latitude, coords.longitude),
      () => setLocationMessage(t.gpsDenied),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }
  function toggleVoice() {
    if (!recognition.current) { setError(t.speechUnsupported); return; }
    if (listening) recognition.current.stop();
    else {
      setError('');
      recognition.current.lang = language === 'fr' ? 'fr-FR' : language === 'ar' ? 'ar-TN' : 'en-US';
      setListening(true);
      try { recognition.current.start(); } catch (reason) { setListening(false); console.error('Speech recognition could not start', reason); setError(t.speechUnsupported); }
    }
  }
  async function publishRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!/^[+()\d\s.-]{8,20}$/.test(form.phone) || form.phone.replace(/\D/g, '').length < 8) { setError(t.phoneInvalid); return; }
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/requests`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, city: city.trim(), when: when.trim(), latitude: position[0], longitude: position[1], address: address || `${position[0].toFixed(5)}, ${position[1].toFixed(5)}` }),
      });
      const payload = await response.json() as { request?: HelpRequest; code?: string; error?: string };
      if (!response.ok || !payload.request || !payload.code) throw new Error(payload.error || 'Request was not accepted');
      let storageAvailable = true;
      try {
        const ids = new Set<string>(JSON.parse(localStorage.getItem('nextgen-owned') || '[]'));
        ids.add(payload.request.id);
        localStorage.setItem('nextgen-owned', JSON.stringify([...ids]));
        localStorage.setItem(`nextgen-code-${payload.request.id}`, payload.code);
      } catch (reason) {
        storageAvailable = false;
        console.error('Unable to save request ownership locally', reason);
      }
      setForm(blankForm);
      setCity('');
      setWhen('');
      setModal({ type: 'success', request: payload.request, code: payload.code });
      setNotice(storageAvailable ? t.requestSent : t.storageWarning);
      window.setTimeout(() => setNotice(''), 6500);
      await refreshRequests();
    } catch (reason) {
      console.error('Unable to publish help request', reason);
      setError(t.requestError);
    } finally { setLoading(false); }
  }
  async function changeStatus(request: HelpRequest, status: Status, details: { helperName?: string; eta?: number; code?: string } = {}) {
    setError('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/requests/${request.id}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, ...details }),
      });
      const payload = await response.json() as { request?: HelpRequest; error?: string };
      if (!response.ok || !payload.request) throw new Error(payload.error || 'Status update rejected');
      setRequests((current) => current.map((item) => item.id === request.id ? payload.request! : item));
      setModal(null);
      setCodeInput('');
      setNotice(status === 'HELPED' ? t.codeSuccess : t.onWay);
      window.setTimeout(() => setNotice(''), 6000);
    } catch (reason) {
      console.error('Unable to update request status', reason);
      setError(details.code ? t.codeError : t.volunteerError);
    }
  }
  function resolveWithCode(request: HelpRequest) {
    let ownCode: string | null = null;
    try { ownCode = localStorage.getItem(`nextgen-code-${request.id}`); }
    catch (reason) { console.error('Unable to read local confirmation code', reason); }
    if (ownCode && ownedIds.has(request.id)) { void changeStatus(request, 'HELPED', { code: ownCode }); return; }
    setCodeInput('');
    setModal({ type: 'code', request });
  }
  const toggleTheme = (next: 'light' | 'dark' | 'contrast') => setTheme(next);
  const openDonation = (association: 'arim' | 'utaim' = 'arim') => {
    setDonationAssociation(association);
    setModal({ type: 'donation' });
  };
  const handleDonationTabKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = donationAssociation === 'arim' ? 'utaim' : 'arim';
    setDonationAssociation(next);
    document.getElementById(`donation-tab-${next}`)?.focus();
  };
  const terrainCaptions = [t.galleryPhoto1, t.galleryPhoto2, t.galleryPhoto3];
  return (
    <div className="app-shell">
      <div className="scroll-progress" aria-hidden="true"><span style={{ width: `${scrollProgress}%` }} /></div>
      <a className="skip-link" href="#main">{language === 'fr' ? 'Aller au contenu principal' : language === 'en' ? 'Skip to main content' : 'انتقل إلى المحتوى الرئيسي'}</a>
      <div className="access-bar">
        <div className="access-inner">
          <span className="access-label"><Accessibility size={16} aria-hidden="true" />{t.accessibility}</span>
          <div className="access-tools">
            <div className="language-control" role="group" aria-label={t.languageSwitch}>
              {(['fr', 'ar', 'en'] as Language[]).map((lang) => <button key={lang} type="button" className={language === lang ? 'lang-choice selected' : 'lang-choice'} onClick={() => setLanguage(lang)} aria-pressed={language === lang}>{lang.toUpperCase()}</button>)}
            </div>
            <span className="tool-divider" aria-hidden="true" />
            <span className="font-label">{t.font}</span>
            <button type="button" className="font-button" onClick={() => setFontSize((value) => Math.max(.9, +(value - .1).toFixed(1)))} aria-label={t.decreaseFont}>A−</button>
            <button type="button" className="font-button" onClick={() => setFontSize(1)} aria-label={t.resetFont}>A</button>
            <button type="button" className="font-button" onClick={() => setFontSize((value) => Math.min(1.25, +(value + .1).toFixed(1)))} aria-label={t.increaseFont}>A+</button>
            <span className="tool-divider" aria-hidden="true" />
            <button type="button" className={`theme-button ${theme === 'light' ? 'active' : ''}`} onClick={() => toggleTheme('light')} aria-label={t.light} aria-pressed={theme === 'light'}><Sun size={16} /></button>
            <button type="button" className={`theme-button ${theme === 'dark' ? 'active' : ''}`} onClick={() => toggleTheme('dark')} aria-label={t.dark} aria-pressed={theme === 'dark'}><Moon size={16} /></button>
            <button type="button" className={`theme-button ${theme === 'contrast' ? 'active' : ''}`} onClick={() => toggleTheme('contrast')} aria-label={t.contrast} aria-pressed={theme === 'contrast'}><Contrast size={16} /></button>
          </div>
        </div>
      </div>
      <header className="site-header">
        <div className="nav-inner">
          <a className="brand" href="#top" aria-label={language === 'fr' ? 'NEXT GEN — accueil' : language === 'en' ? 'NEXT GEN — home' : 'NEXT GEN — الصفحة الرئيسية'}>
            <img src={assetUrl('nextgen-logo-transparent.png')} alt="" className="brand-mark" />
            <span className="brand-copy"><small>{t.tagline}</small></span>
          </a>
          <nav className="main-nav" aria-label={language === 'fr' ? 'Navigation principale' : language === 'en' ? 'Main navigation' : 'التنقل الرئيسي'}>
            <a href="#demandes">{e.navRequests}</a><a href="#comment">{e.navHow}</a><a href="#arim">{e.navArim}</a><a href="#histoire">{e.navStory}</a>
          </nav>
          <a className="nav-cta" href="#help"><Plus size={17} />{t.cta}</a>
        </div>
      </header>
      <main id="main">
        <section className="hero" id="top">
          <div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
          <div className="hero-inner">
            <div className="hero-copy">
              <span className="eyebrow hero-eyebrow"><span className="eyebrow-dot" />{t.badge}</span>
              <h1>{t.heroTitle}</h1>
              <p>{language === 'fr' ? 'Un coup de main, tout près de vous. Next Gen met en lien les personnes qui ont besoin d’aide et celles qui peuvent en offrir, partout en Tunisie.' : t.heroText}</p>
              <div className="hero-actions"><a className="button button-gradient" href="#help"><HeartHandshake size={19} />{t.cta}<ArrowDown size={16} /></a><a className="button button-ghost" href="#demandes">{t.seeMap}<Navigation size={17} /></a><button type="button" className="button button-ghost" onClick={() => openDonation('arim')}><HeartHandshake size={17} />{e.donate}</button></div>
              <div className="hero-proof"><span className="avatar-stack"><i>♡</i><i>+</i><i>♥</i></span><span>{t.people}</span></div>
            </div>
            <section className="hero-art" aria-label={t.community}>
              <div className="hero-logo-area">
                <span className={`hero-live-badge ${apiOnline ? '' : 'offline'}`}><i />{apiOnline ? (language === 'fr' ? 'En direct' : language === 'en' ? 'Live' : 'مباشر') : (language === 'fr' ? 'Hors ligne' : language === 'en' ? 'Offline' : 'غير متصل')}</span>
                <img className="hero-logo" src={assetUrl('nextgen-logo-transparent.png')} alt="Logo NEXT GEN" />
              </div>
              <div className="hero-card-info">
                <div className="hero-card-heading"><h3>{t.volunteerAction}</h3><p>{t.heroCardDescription}</p></div>
                <div className="hero-card-stats" aria-label={t.navRequests}>
                  <div className="hero-card-stat"><strong>{requests.filter((request) => request.status === 'NEEDS_HELP').length.toLocaleString(language === 'ar' ? 'ar-TN' : language === 'en' ? 'en-US' : 'fr-FR')}</strong><span>{t.openRequests}</span></div>
                  <div className="hero-card-stat"><strong>{requests.filter((request) => request.status === 'HELPER_ON_THE_WAY').length.toLocaleString(language === 'ar' ? 'ar-TN' : language === 'en' ? 'en-US' : 'fr-FR')}</strong><span>{t.inProgress}</span></div>
                  <div className="hero-card-stat"><strong>{requests.filter((request) => request.status === 'HELPED').length.toLocaleString(language === 'ar' ? 'ar-TN' : language === 'en' ? 'en-US' : 'fr-FR')}</strong><span>{t.resolvedStat}</span></div>
                </div>
              </div>
            </section>
          </div>
          <div className="hero-bottom-curve" />
        </section>
        <section className="workspace section-wrap" id="demandes" aria-labelledby="feed-heading">
          <div className="section-heading workspace-heading">
            <div><span className="eyebrow">{t.navRequests}</span><h2 id="feed-heading">{language === 'fr' ? 'Un voisin a peut-être déjà la solution.' : language === 'en' ? 'A neighbour may already have the answer.' : 'قد يكون لدى أحد الجيران الحل.'}</h2><p>{activeRequests.length.toLocaleString(language === 'ar' ? 'ar-TN' : language === 'en' ? 'en-US' : 'fr-FR')} · {filteredRequests.length.toLocaleString(language === 'ar' ? 'ar-TN' : language === 'en' ? 'en-US' : 'fr-FR')}</p></div>
            <a className="text-link" href="#help">{t.cta}<ArrowDown size={16} /></a>
          </div>
          <div className="workspace-layout">
            <div className="feed-panel">
              <div className="feed-topline"><div className="feed-tabs" role="tablist" aria-label={t.navRequests}><button type="button" role="tab" aria-selected={tab === 'open'} className={tab === 'open' ? 'feed-tab selected' : 'feed-tab'} onClick={() => setTab('open')}>{t.openTab}<span>{requests.filter((request) => request.status === 'NEEDS_HELP').length}</span></button><button type="button" role="tab" aria-selected={tab === 'inProgress'} className={tab === 'inProgress' ? 'feed-tab selected' : 'feed-tab'} onClick={() => setTab('inProgress')}>{t.inProgressTab}<span>{requests.filter((request) => request.status === 'HELPER_ON_THE_WAY').length}</span></button></div><button type="button" className="filter-button" onClick={() => document.getElementById('category-filter')?.focus()}><ChevronDown size={15} />{t.filters}</button></div>
              <div className="filter-row filter-controls"><select aria-label={t.category} id="category-filter" value={filter} onChange={(event) => setFilter(event.target.value as Category | 'all')}><option value="all">{t.allCategories}</option>{categories.map((category) => <option value={category} key={category}>{categoryName[category][language]}</option>)}</select><input aria-label={t.city} value={cityFilter} onChange={(event) => setCityFilter(event.target.value)} placeholder={t.cityPlaceholder} /><select aria-label={t.urgency} value={urgentOnly ? 'urgent' : 'all'} onChange={(event) => setUrgentOnly(event.target.value === 'urgent')}><option value="all">{t.allUrgencies}</option><option value="urgent">{t.urgentOnly}</option></select></div>
              <div className="request-list" aria-live="polite">
                {filteredRequests.length === 0 && <div className="empty-state"><div><HeartHandshake size={27} /></div><h3>{t.noRequests}</h3><p>{t.community}</p></div>}
                {filteredRequests.map((request) => <RequestCard key={request.id} request={request} t={t} language={language} owned={ownedIds.has(request.id)} distance={hasLocation ? distanceKm(position[0], position[1], request.latitude, request.longitude) : undefined} onVolunteer={() => { setHelperName(''); setEta('10'); setModal({ type: 'volunteer', request }); }} onResolve={() => resolveWithCode(request)} onRelease={() => void changeStatus(request, 'NEEDS_HELP')} />)}
              </div>
            </div>
            <div className={`map-panel ${mobileView === 'map' ? 'show-mobile-map' : ''}`} role="region" aria-label={t.map}>
              <div className="map-header"><div><span className="map-live-dot" /><strong>{language === 'fr' ? 'Autour de vous' : language === 'en' ? 'Around you' : 'بالقرب منك'}</strong></div><span>{activeRequests.length} {t.active}</span></div>
              <MapContainer center={tunisCenter} zoom={12} scrollWheelZoom={false} className="request-map">
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <MapResize active={mobileView === 'map'} />
                {activeRequests.map((request) => <Marker key={request.id} position={[request.latitude, request.longitude]} icon={pinIcon(request.status, ownedIds.has(request.id))}><MapPopup request={request} t={t} language={language} onVolunteer={() => { setModal({ type: 'volunteer', request }); }} onResolve={() => resolveWithCode(request)} /></Marker>)}
                <Marker position={position} icon={userPin} />
              </MapContainer>
              <div className="map-legend"><span><i className="legend-dot pink" />{t.needs}</span><span><i className="legend-dot blue" />{t.onWay}</span></div>
              <div className="map-location-tag"><LocateFixed size={15} />{address || 'Tunis, Tunisie'}</div>
            </div>
          </div>
          <div className="mobile-map-switch" role="group" aria-label={t.map}><button type="button" className={mobileView === 'list' ? 'active' : ''} onClick={() => setMobileView('list')}>{t.list}</button><button type="button" className={mobileView === 'map' ? 'active' : ''} onClick={() => setMobileView('map')}>{t.map}</button></div>
        </section>
        <section className="how-section" id="comment">
          <div className="section-wrap how-inner"><div className="how-intro"><span className="eyebrow">{t.howWorks}</span><h2>{language === 'fr' ? 'Un peu d’entraide, en trois étapes.' : language === 'en' ? 'A little help, in three simple steps.' : 'مساعدة بسيطة في ثلاث خطوات.'}</h2><p>{t.notice}</p></div>
            <div className="steps"><article><span className="step-number">01</span><div className="step-icon"><MessageCircle size={23} /></div><h3>{t.howStep1}</h3></article><article><span className="step-number">02</span><div className="step-icon"><Users size={23} /></div><h3>{t.howStep2}</h3></article><article><span className="step-number">03</span><div className="step-icon"><Check size={23} /></div><h3>{t.howStep3}</h3></article></div>
          </div>
        </section>
        <section className="demo-section section-wrap" aria-labelledby="demo-heading">
          <div className="demo-phone" aria-hidden="true">
            {demoSlides.map((slide, index) => <div key={slide.caption} className={`demo-phone-slide ${demoStep === index ? 'active' : ''}`}><span>{slide.emoji}</span><strong>{slide.caption}</strong></div>)}
          </div>
          <div className="demo-copy"><span className="eyebrow">{e.demoEyebrow}</span><h2 id="demo-heading">{e.demoTitle}</h2><p>{e.demoSteps[demoStep]}</p><div className="demo-controls" role="group" aria-label={e.demoTitle}>{e.demoSteps.map((_, index) => <button key={index} type="button" className={`demo-progress ${demoStep === index ? 'active' : ''}`} aria-pressed={demoStep === index} aria-label={`${index + 1}`} onClick={() => setDemoStep(index)} />)}</div><button type="button" className="demo-playback" disabled={reducedMotion} onClick={() => setDemoPlaying((playing) => !playing)}>{reducedMotion ? (language === 'fr' ? 'Lecture' : language === 'en' ? 'Play' : 'تشغيل') : demoPlaying ? 'Pause' : language === 'fr' ? 'Lecture' : language === 'en' ? 'Play' : 'تشغيل'}</button></div>
        </section>
        <section className="mission-section section-wrap" id="arim">
          <div className="mission-visual"><div className="mission-photo"><img src={photo9} alt={t.galleryPhoto1} loading="lazy" /></div><div className="mission-quote"><p>{t.noPhoto}</p><small>— NEXT GEN</small></div><div className="mission-dots" /></div>
          <div className="mission-copy"><span className="eyebrow">{e.arimEyebrow}</span><h2>{e.arimTitle}</h2><p>{e.arimText}</p><ul><li><Check size={16} />{t.missionPoint1}</li><li><Check size={16} />{t.missionPoint2}</li><li><Check size={16} />{language === 'fr' ? 'Trois langues : français, arabe, anglais.' : language === 'en' ? 'Three languages: French, Arabic and English.' : 'ثلاث لغات: الفرنسية والعربية والإنجليزية.'}</li></ul><div className="partner-note"><span className="partner-heart" aria-hidden="true">♥</span><strong>ARIM Sousse · {language === 'fr' ? 'Association Régionale des Insuffisants Moteurs et Polyhandicapés' : language === 'en' ? 'Regional Association for People with Motor Disabilities' : 'الجمعية الجهوية للمعوقين حركيًا ومتعددي الإعاقة'}</strong></div><p>{language === 'fr' ? 'Nous avons rencontré l’ARIM, l’Association Régionale des Insuffisants Moteurs et Polyhandicapés de Sousse. Notre visite, les personnes rencontrées et les messages partagés ont inspiré cette plateforme.' : language === 'en' ? 'We met with ARIM, the Regional Association for People with Motor Disabilities and Multiple Disabilities in Sousse. Our visit, the people we met and the messages we shared inspired this platform.' : 'زرنا جمعية ARIM، الجمعية الجهوية للمعوقين حركيًا ومتعددي الإعاقة في سوسة. ألهمتنا زيارتنا والأشخاص الذين التقيناهم والرسائل التي تبادلناها لإنشاء هذه المنصة.'}</p><button type="button" className="text-link" onClick={() => openDonation('arim')}>{e.donate}<ArrowDown size={16} /></button></div>
        </section>
        <section className="utaim-section" id="utaim"><div className="section-wrap"><div className="utaim-intro"><span className="eyebrow">{e.utaimEyebrow}</span><h2>{e.utaimTitle}</h2><p>{e.utaimText}</p></div><div className="utaim-gallery">{e.utaimPhotos.map((caption, index) => <figure key={caption}><img src={utaimPhotos[index]} alt={caption} loading="lazy" /><figcaption><span className="utaim-caption">{caption}</span><span className="utaim-count">0{index + 1} / 03</span></figcaption></figure>)}</div><button type="button" className="button button-gradient utaim-donate" onClick={() => openDonation('utaim')}><HeartHandshake size={17} />{language === 'fr' ? 'Faire un don à l’UTAIM' : language === 'en' ? 'Donate to UTAIM' : 'التبرع لـ UTAIM'}</button></div></section>
        <section className="impact-section section-wrap"><span className="eyebrow">{e.impactEyebrow}</span><h2>{e.impactTitle}</h2><div className="impact-grid"><article><strong>{requests.length}</strong><span>{e.impactLabels[0]}</span></article><article><strong>{activeRequests.length}</strong><span>{e.impactLabels[1]}</span></article><article><strong>{requests.filter((request) => request.status === 'HELPED').length}</strong><span>{e.impactLabels[2]}</span></article><article><strong>2</strong><span>{e.impactLabels[3]}</span></article><article><strong>3</strong><span>{e.impactLabels[4]}</span></article></div></section>
        <section className="story-section" id="histoire"><div className="section-wrap"><span className="eyebrow">{e.storyEyebrow}</span><h2>{e.storyTitle}</h2><ol className="story-timeline">{e.storyMilestones.map(([title, description]) => <li key={title}><span className="timeline-number" aria-hidden="true" /><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol></div></section>
        <section className="community-section" id="community"><div className="section-wrap community-inner"><div className="section-heading community-heading"><div><span className="eyebrow">{t.galleryEyebrow}</span><h2>{t.galleryTitle}</h2><p>{t.galleryText}</p></div></div>
          <div className="gallery-grid">
            {terrainPhotos.map((photo, index) => <article className="gallery-card" key={terrainCaptions[index]}><img src={photo} alt={terrainCaptions[index]} loading="lazy" /><div className="gallery-caption"><span>{terrainCaptions[index]}</span><small>0{index + 1} / 03</small></div></article>)}
          </div>
        </div></section>
        <section className="team-section section-wrap"><img src={photo8} alt={t.galleryPhoto3} loading="lazy" /><div><span className="eyebrow">{e.teamEyebrow}</span><h2>{e.teamTitle}</h2><p>{e.teamText}</p></div></section>
        <section className="request-section" id="help"><div className="section-wrap request-layout"><div className="request-intro"><span className="eyebrow">{t.cta}</span><h2>{t.requestTitle}</h2><p>{t.requestText}</p><div className="privacy-note"><ShieldCheck size={21} /><span>{t.requestPrivacy}</span></div><div className="request-support"><span className="support-icon"><HeartHandshake size={20} /></span><span><b>{t.community}</b><small>{t.people}</small></span></div></div>
          <form className="help-form" onSubmit={(event) => void publishRequest(event)}>
            <p className="form-required">{t.requiredFields}</p>
            <div className="form-row"><label>{t.fullName} <span>*</span><input required autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={language === 'fr' ? 'Nom et prénom' : language === 'en' ? 'Full name' : 'الاسم واللقب'} /></label><label>{t.phone} <span>*</span><input required autoComplete="tel" inputMode="tel" type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+216 20 000 000" /></label></div>
            <label>{t.category} <span>*</span><select required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as Category })}>{categories.map((category) => <option key={category} value={category}>{categoryName[category][language]}</option>)}</select></label>
            <label>{t.description} <span>*</span><span className="textarea-wrap"><textarea required rows={4} maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder={language === 'fr' ? 'Expliquez-nous ce qui vous aiderait…' : language === 'en' ? 'Tell us what would help you…' : 'أخبرنا كيف يمكننا مساعدتك…'} /><button className={`voice-button ${listening ? 'recording' : ''}`} type="button" onClick={toggleVoice} aria-label={listening ? t.speaking : t.microphone} title={listening ? t.speaking : t.microphone}><Mic size={18} /></button></span>{listening && <small className="field-hint" aria-live="polite">{t.speaking}</small>}</label>
            <div className="form-row"><label>{t.city} <span>*</span><input required maxLength={100} value={city} onChange={(event) => setCity(event.target.value)} placeholder={t.cityPlaceholder} /></label><label>{t.when} <span>*</span><input required maxLength={100} value={when} onChange={(event) => setWhen(event.target.value)} placeholder={t.whenPlaceholder} /></label></div>
            <fieldset className="urgency-field"><legend>{t.urgency} <span>*</span></legend><label className={`urgency-option ${form.urgency === 'normal' ? 'selected' : ''}`}><input type="radio" name="urgency" value="normal" checked={form.urgency === 'normal'} onChange={() => setForm({ ...form, urgency: 'normal' })} /><span className="urgency-dot normal-dot" />{t.normal}</label><label className={`urgency-option urgent-option ${form.urgency === 'urgent' ? 'selected' : ''}`}><input type="radio" name="urgency" value="urgent" checked={form.urgency === 'urgent'} onChange={() => setForm({ ...form, urgency: 'urgent' })} /><span className="urgency-dot urgent-dot" />{t.urgent}</label></fieldset>
            <div className="form-map-heading"><strong>{t.location}</strong><button type="button" className="location-button" onClick={useCurrentLocation}><LocateFixed size={16} />{t.locate}</button></div>
            <p className="field-hint">{locationMessage || t.mapPinHint}</p>
            <div className="form-map"><MapContainer center={position} zoom={14} scrollWheelZoom={false} className="pin-map"><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><MapClick onPick={choosePosition} /><RecenterMap position={position} /><Marker position={position} icon={userPin} draggable eventHandlers={{ dragend: (event) => { const point = (event.target as L.Marker).getLatLng(); choosePosition(point.lat, point.lng); } }} /></MapContainer><div className="address-chip"><MapPin size={14} />{address || 'Tunis, Tunisie'}</div></div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button button-gradient publish-button" disabled={loading}><Send size={17} />{loading ? (language === 'fr' ? 'Publication…' : language === 'en' ? 'Publishing…' : 'جارٍ النشر…') : t.publish}</button>
          </form>
        </div></section>
        <section className="partner-donation" id="partners"><div className="section-wrap"><div><h2>{language === 'fr' ? 'Soutenir l’ARIM' : language === 'en' ? 'Support ARIM' : 'ادعموا ARIM'}</h2><p>{language === 'fr' ? 'Chaque geste aide les personnes en situation de handicap moteur et de polyhandicap de la région de Sousse. Contactez directement l’association pour donner.' : language === 'en' ? 'Every gesture helps people with motor disabilities and multiple disabilities in the Sousse region. Contact the association directly to donate.' : 'كل مبادرة تساعد الأشخاص ذوي الإعاقة الحركية والمتعددة في منطقة سوسة. تواصلوا مباشرة مع الجمعية للتبرع.'}</p></div><div className="partner-actions"><button type="button" onClick={() => openDonation('arim')}><HeartHandshake size={17} />ARIM Sousse</button><button type="button" onClick={() => openDonation('utaim')}><HeartHandshake size={17} />UTAIM Kébili</button></div></div></section>
        <section className="faq-section section-wrap"><h2>{e.faqTitle}</h2><div className="faq-list">{e.faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></section>
      </main>
      <footer className="site-footer"><div className="footer-inner"><a className="brand footer-brand" href="#top"><span className="brand-copy"><strong>NEXT GEN</strong></span></a><p>{language === 'fr' ? 'Next Gen est un projet étudiant de développement durable, conçu avec et pour les personnes en situation de handicap, en partenariat avec l’ARIM Sousse. C’est un prototype : il met les gens en relation mais ne vérifie pas les identités.' : language === 'en' ? 'Next Gen is a student sustainable-development project, created with and for people with disabilities, in partnership with ARIM Sousse. This prototype connects people but does not verify identities.' : 'Next Gen مشروع طلابي للتنمية المستدامة، صُمم مع الأشخاص ذوي الإعاقة ومن أجلهم، بالشراكة مع ARIM سوسة. هذه نسخة تجريبية تصل بين الأشخاص لكنها لا تتحقق من هوياتهم.'}</p><div className="footer-contact"><a href="tel:+21673826666">ARIM Sousse · 73 826 666</a><a href="mailto:arimsousse@gmail.com">arimsousse@gmail.com</a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} NEXT GEN · Tunisie</span><span>{language === 'fr' ? 'Fait avec cœur, pour tous.' : language === 'en' ? 'Made with care, for everyone.' : 'صُنع بمحبة، للجميع.'} <span aria-hidden="true">♡</span></span></div></div></footer>
      <div className="sr-only" aria-live="polite">{notice}</div>
      {notice && <div className="toast" role="status"><Check size={18} />{notice}<button type="button" onClick={() => setNotice('')} aria-label={t.close}><X size={17} /></button></div>}
      {modal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className={modal.type === 'donation' ? 'dialog donation-dialog' : 'dialog'} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialog-close" type="button" onClick={() => setModal(null)} aria-label={t.close}><X size={20} /></button>
        {modal.type === 'success' && <><div className="dialog-icon success-icon"><Check size={26} /></div><span className="eyebrow">{t.confirmation}</span><h2 id="dialog-title">{t.requestSent}</h2><p>{t.confirmText}</p><div className="confirmation-code">{modal.code}</div><button type="button" className="button button-gradient dialog-action" onClick={() => setModal(null)}>{t.close}</button></>}
        {modal.type === 'code' && modal.request && <><div className="dialog-icon"><ShieldCheck size={25} /></div><span className="eyebrow">{t.confirmation}</span><h2 id="dialog-title">{t.ownResolved}</h2><p>{t.confirmText}</p><form onSubmit={(event) => { event.preventDefault(); void changeStatus(modal.request!, 'HELPED', { code: codeInput }); }}><label>{t.confirmCode}<input autoFocus required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={codeInput} onChange={(event) => setCodeInput(event.target.value.replace(/\D/g, '').slice(0, 4))} placeholder={t.codePlaceholder} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="button button-gradient dialog-action">{t.verify}</button></form></>}
        {modal.type === 'volunteer' && modal.request && <><div className="dialog-icon"><HeartHandshake size={25} /></div><span className="eyebrow">{t.volunteerModal}</span><h2 id="dialog-title">{t.arrive}</h2><p>{modal.request.address}</p><form onSubmit={(event) => { event.preventDefault(); void changeStatus(modal.request!, 'HELPER_ON_THE_WAY', { helperName, eta: Number(eta) }); }}><label>{t.helperName}<input required maxLength={50} autoFocus value={helperName} onChange={(event) => setHelperName(event.target.value)} /></label><label>{t.eta}<span className="minutes-input"><input type="number" min="1" max="240" required value={eta} onChange={(event) => setEta(event.target.value)} /><span>{t.minutes}</span></span></label>{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="button button-gradient dialog-action">{t.send}</button></form></>}
        {modal.type === 'donation' && <div className="donation-dialog-content">
          <h2 id="dialog-title">{d.title}</h2>
          <div className="donation-tabs" role="tablist" aria-label={d.title}>
            <button id="donation-tab-arim" type="button" role="tab" tabIndex={donationAssociation === 'arim' ? 0 : -1} aria-controls="donation-details" aria-selected={donationAssociation === 'arim'} className={donationAssociation === 'arim' ? 'active' : ''} onKeyDown={handleDonationTabKey} onClick={() => setDonationAssociation('arim')}>ARIM Sousse</button>
            <button id="donation-tab-utaim" type="button" role="tab" tabIndex={donationAssociation === 'utaim' ? 0 : -1} aria-controls="donation-details" aria-selected={donationAssociation === 'utaim'} className={donationAssociation === 'utaim' ? 'active' : ''} onKeyDown={handleDonationTabKey} onClick={() => setDonationAssociation('utaim')}>UTAIM Kébili</button>
          </div>
          <div id="donation-details" role="tabpanel" aria-labelledby={`donation-tab-${donationAssociation}`}>
          <p>{d.contact(donationAssociation === 'arim' ? 'ARIM Sousse' : 'UTAIM Kébili')}</p>
          <p className="donation-info">{d.noPayment}</p>
          {donationAssociation === 'arim' ? <div className="donation-contacts">
            <a className="donation-phone" href="tel:+21673826666" aria-label={`${d.phone}: +216 73 826 666`}>+216 73 826 666</a>
            <a href="mailto:arimsousse@gmail.com" aria-label={d.email}>arimsousse@gmail.com</a>
          </div> : <div className="donation-contacts">{UTAIM_DONATION_CONTACT.phone || UTAIM_DONATION_CONTACT.email
            ? <>{UTAIM_DONATION_CONTACT.phone && <a className="donation-phone" href={`tel:${UTAIM_DONATION_CONTACT.phone}`}>{UTAIM_DONATION_CONTACT.phone}</a>}{UTAIM_DONATION_CONTACT.email && <a href={`mailto:${UTAIM_DONATION_CONTACT.email}`}>{UTAIM_DONATION_CONTACT.email}</a>}</>
            : <p>{d.unavailable}</p>}</div>}
          <p className="donation-note">{d.note}</p>
          <div className="donation-actions">
            {donationAssociation === 'arim' && <a className="button button-gradient" href="tel:+21673826666"><Phone size={17} />{d.call}</a>}
            <button type="button" className="button button-outline" onClick={() => setModal(null)}>{t.close}</button>
          </div>
          </div>
        </div>}
      </section></div>}
      {!apiOnline && <div className="offline-banner" role="status">{language === 'fr' ? 'Connexion au service interrompue. Certaines actions peuvent être indisponibles.' : language === 'en' ? 'Service connection interrupted. Some actions may be unavailable.' : 'انقطع الاتصال بالخدمة. قد لا تتوفر بعض الإجراءات.'}</div>}
    </div>
  );
}

function MapPopup({ request, t, language, onVolunteer, onResolve }: { request: HelpRequest; t: Copy; language: Language; onVolunteer: () => void; onResolve: () => void }) {
  const CatIcon = categoryIcon[request.category];
  return <div className="map-popup-content"><strong><CatIcon size={15} />{categoryName[request.category][language]}</strong><p>{request.description}</p><small>{request.address}</small>{request.status === 'NEEDS_HELP' && <button type="button" onClick={onVolunteer}>{t.arrive}</button>}{request.status === 'HELPER_ON_THE_WAY' && <button type="button" onClick={onResolve}>{t.resolve}</button>}</div>;
}
function RequestCard({ request, t, language, owned, distance, onVolunteer, onResolve, onRelease }: { request: HelpRequest; t: Copy; language: Language; owned: boolean; distance?: number; onVolunteer: () => void; onResolve: () => void; onRelease: () => void }) {
  const CatIcon = categoryIcon[request.category];
  const phoneLink = request.status === 'HELPED' ? null : request.phone;
  const whatsapp = `https://wa.me/${request.phone.replace(/\D/g, '')}?text=${encodeURIComponent(language === 'fr' ? `Bonjour ${request.name.split(' ')[0]}, je viens de voir votre demande sur NEXT GEN. Je peux vous aider ?` : language === 'en' ? `Hello ${request.name.split(' ')[0]}, I saw your NEXT GEN request. Can I help?` : `مرحبًا ${request.name.split(' ')[0]}، رأيت طلبك على NEXT GEN. هل يمكنني مساعدتك؟`)}`;
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${request.latitude},${request.longitude}`;
  return <article className={`request-card ${request.status === 'HELPED' ? 'resolved-card' : ''}`}>
    <div className="card-top"><span className={`category-icon category-${request.category}`}><CatIcon size={19} /></span><div className="card-title"><span className={`status-badge status-${request.status.toLowerCase()}`}><i />{request.status === 'NEEDS_HELP' ? t.needs : request.status === 'HELPER_ON_THE_WAY' ? t.onWay : t.resolved}</span><h3>{categoryName[request.category][language]}</h3></div><time>{formatTime(request.createdAt, language)}</time></div>
    {request.status === 'HELPED' && <div className="resolved-banner"><Check size={16} />{t.alreadyHelped}</div>}
    {request.urgency === 'urgent' && request.status !== 'HELPED' && <span className="urgent-badge">{t.urgentLabel}</span>}
    <p className="request-description">{request.description}</p>
    <div className="request-meta"><span><MapPin size={14} />{request.city || request.address}</span>{request.when && <span><Clock3 size={13} />{request.when}</span>}{distance !== undefined && request.status !== 'HELPED' && <span><Navigation size={13} />{distance.toFixed(1)} km {t.fromYou}</span>}{request.status === 'HELPER_ON_THE_WAY' && request.helperName && <span><HeartHandshake size={14} />{request.helperName}{request.eta ? ` · ${request.eta} ${t.minutes}` : ''}</span>}</div>
    {request.status !== 'HELPED' && <div className="request-actions">
      {phoneLink && <a className="action-button" href={`tel:${phoneLink}`}><Phone size={15} />{t.call}</a>}
      {phoneLink && <a className="action-button" href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={15} />{t.whatsapp}</a>}
      <a className="action-button directions-link" href={maps} target="_blank" rel="noreferrer"><Navigation size={15} />{t.directions}</a>
    </div>}
    {request.status === 'NEEDS_HELP' && !owned && <button type="button" className="card-primary-action" onClick={onVolunteer}><HeartHandshake size={17} />{t.arrive}</button>}
    {request.status === 'HELPER_ON_THE_WAY' && <div className="card-status-actions">{owned && <button type="button" className="card-secondary-action" onClick={onRelease}>{t.release}</button>}<button type="button" className="card-primary-action" onClick={onResolve}><Check size={17} />{owned ? t.ownResolved : t.resolve}</button></div>}
    {request.status === 'NEEDS_HELP' && owned && <button type="button" className="card-primary-action own-action" onClick={onResolve}><Check size={17} />{t.ownResolved}</button>}
    {request.status === 'HELPED' && <div className="phone-hidden"><ShieldCheck size={15} />{t.notice}</div>}
  </article>;
}

export default App;
