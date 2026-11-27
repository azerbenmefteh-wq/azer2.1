import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { io } from 'socket.io-client';
import {
  Accessibility, ArrowDown, Check, ChevronDown, HeartHandshake,
  MapPin, MessageCircle, Mic, Navigation, Phone, Plus, Send, ShieldCheck,
  Sun, Moon, Contrast, X, LocateFixed, Users, HandHeart, CircleHelp,
} from 'lucide-react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const assetUrl = (filename: string) => `${import.meta.env.BASE_URL}${filename}`;

type Language = 'fr' | 'ar' | 'en';
type Status = 'NEEDS_HELP' | 'HELPER_ON_THE_WAY' | 'HELPED';
type Category = 'mobility' | 'orientation' | 'medical' | 'transport' | 'daily' | 'emergency';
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
  address: string; createdAt: string; helperName?: string; eta?: number;
};
type Copy = {
  tagline: string; navHelp: string; navAbout: string; navGallery: string; navRequests: string;
  badge: string; heroTitle: string; heroText: string; cta: string; seeMap: string; people: string;
  active: string; helped: string; missionEyebrow: string; missionTitle: string; missionText: string;
  missionPoint1: string; missionPoint2: string; galleryEyebrow: string; galleryTitle: string;
  galleryText: string; galleryPhoto1: string; galleryPhoto2: string; galleryPhoto3: string;
  galleryPhoto4: string; galleryPhoto5: string; galleryPhoto6: string; community: string;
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
  howStep3: string; notice: string; alreadyHelped: string; filters: string; allCategories: string;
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
};
const copy: Record<Language, Copy> = {
  fr: {
    tagline: 'L’entraide qui nous rapproche', navHelp: 'Demander de l’aide', navAbout: 'Notre mission',
    navGallery: 'La communauté', navRequests: 'Les demandes', badge: 'ENSEMBLE, PLUS FORTS',
    heroTitle: 'Personne ne devrait traverser une difficulté seul·e.', heroText: 'Un coup de main, tout près de vous. NEXT GEN met en lien les personnes qui ont besoin d’aide et celles qui peuvent en offrir, partout en Tunisie.',
    cta: 'Demander de l’aide', seeMap: 'Voir les demandes', people: 'Une communauté qui veille les uns sur les autres',
    active: 'demandes actives', helped: 'personnes aidées', missionEyebrow: 'NOTRE ENGAGEMENT', results: 'résultats',
    missionTitle: 'Chaque personne mérite une main tendue.', missionText: 'NEXT GEN est une plateforme d’entraide imaginée avec et pour les personnes en situation de handicap. Parce que demander de l’aide devrait être simple, digne et sûr.',
    missionPoint1: 'Une aide locale, humaine et rapide.', missionPoint2: 'Conçue pour être accessible à toutes et tous.',
    galleryEyebrow: 'TERRAIN', galleryTitle: 'L’entraide en action.',
    galleryText: 'Chaque geste compte. Rejoignez celles et ceux qui font de leur quartier un lieu plus accueillant.',
    galleryPhoto1: 'Un moment de solidarité dans la communauté.',
    galleryPhoto2: 'Des voisins qui se rassemblent.',
    galleryPhoto3: 'Un coup de main, tout près de vous.',
    galleryPhoto4: 'La communauté avance ensemble.',
    galleryPhoto5: 'Des gestes simples qui rapprochent.',
    galleryPhoto6: 'Une entraide qui rend le quartier plus accueillant.',
    community: 'Une communauté attentive', requestTitle: 'De quoi avez-vous besoin ?', requestText: 'Décrivez votre besoin. Une personne de votre quartier pourra vous répondre.',
    fullName: 'Nom complet', phone: 'Numéro de téléphone', category: 'Type d’aide', description: 'Description du problème',
    urgency: 'Niveau d’urgence', normal: 'Normal', urgent: 'Urgent', location: 'Votre position',
    locate: 'Partager ma position actuelle', locationHint: 'Vous pouvez déplacer le repère sur la carte pour préciser votre adresse.',
    publish: 'Publier ma demande', noRequests: 'Aucune demande pour le moment. Votre communauté reste là.',
    filterAll: 'Toutes', map: 'Carte', list: 'Liste', activeTab: 'En cours', helpedTab: 'Déjà aidés',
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
    howStep3: 'Confirmez la résolution avec votre code personnel.', notice: 'Votre numéro est masqué dès que la demande est résolue.',
    alreadyHelped: 'Cette personne a déjà reçu de l’aide — aucune action supplémentaire n’est nécessaire.',
    filters: 'Filtres', allCategories: 'Tous les types', owned: 'Ma demande', ownResolved: 'J’ai reçu de l’aide',
    volunteerError: 'Impossible de mettre à jour le statut. Réessayez.', geolocationError: 'La localisation n’a pas pu être obtenue.',
    mapPinHint: 'Touchez la carte ou déplacez le repère pour ajuster votre position.',
    urgentLabel: 'URGENT', needType: 'Besoin', requiredFields: 'Les champs marqués d’un astérisque sont obligatoires.', fromYou: 'de vous',
    decreaseFont: 'Réduire la taille du texte', resetFont: 'Taille du texte par défaut', increaseFont: 'Augmenter la taille du texte', microphone: 'Saisie vocale',
    languageSwitch: 'Choisir la langue',
    storageWarning: 'Le code ne peut pas être enregistré sur cet appareil. Conservez-le en lieu sûr.',
    volunteerAction: 'Action bénévole',
    heroCardDescription: 'Jeunes de Sidi Bouzid, Kairouan, Gafsa et de toute la Tunisie construisent un avenir plus solidaire.',
    openRequests: 'Demandes ouvertes',
    inProgress: 'En cours',
    resolvedStat: 'Résolues',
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
    galleryPhoto1: 'A moment of community solidarity.',
    galleryPhoto2: 'Neighbours coming together.',
    galleryPhoto3: 'A helping hand, close by.',
    galleryPhoto4: 'The community moving forward together.',
    galleryPhoto5: 'Small gestures that bring us closer.',
    galleryPhoto6: 'Helping make the neighbourhood more welcoming.',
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
    howStep3: 'Confirm the request is resolved with your personal code.', notice: 'Your phone number is hidden once the request is resolved.',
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
    galleryPhoto1: 'لحظة تضامن بين أفراد المجتمع.',
    galleryPhoto2: 'جيران يجتمعون معًا.',
    galleryPhoto3: 'يد مساعدة بالقرب منك.',
    galleryPhoto4: 'المجتمع يتقدم معًا.',
    galleryPhoto5: 'مبادرات بسيطة تقرّبنا.',
    galleryPhoto6: 'تضامن يجعل الحي أكثر ترحيبًا.',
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
    howStep3: 'أكد حل الطلب باستخدام رمزك الشخصي.', notice: 'يُخفى رقم هاتفك عند حل الطلب.',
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
  },
};

const categories: Category[] = ['mobility', 'orientation', 'medical', 'transport', 'daily', 'emergency'];
const categoryIcon: Record<Category, typeof Accessibility> = {
  mobility: Accessibility, orientation: Navigation, medical: HeartHandshake,
  transport: Users, daily: HandHeart, emergency: CircleHelp,
};
const categoryName: Record<Category, Record<Language, string>> = {
  mobility: { fr: 'Mobilité / fauteuil roulant', en: 'Mobility / wheelchair', ar: 'التنقل / كرسي متحرك' },
  orientation: { fr: 'Traversée / orientation', en: 'Crossing / directions', ar: 'عبور / توجيه' },
  medical: { fr: 'Médical / pharmacie', en: 'Medical / pharmacy', ar: 'طبي / صيدلية' },
  transport: { fr: 'Transport', en: 'Transport', ar: 'نقل' },
  daily: { fr: 'Aide quotidienne', en: 'Everyday assistance', ar: 'مساعدة يومية' },
  emergency: { fr: 'Urgence immédiate', en: 'Immediate emergency', ar: 'حالة طارئة' },
};
const tunisCenter: [number, number] = [36.8065, 10.1815];
const blankForm = { name: '', phone: '', category: 'mobility' as Category, description: '', urgency: 'normal' as 'normal' | 'urgent' };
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
  const [position, setPosition] = useState<[number, number]>(tunisCenter);
  const [hasLocation, setHasLocation] = useState(false);
  const [address, setAddress] = useState('');
  const [locationMessage, setLocationMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [tab, setTab] = useState<'active' | 'helped'>('active');
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [modal, setModal] = useState<{ type: 'code' | 'volunteer' | 'success'; request?: HelpRequest; code?: string } | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [helperName, setHelperName] = useState('');
  const [eta, setEta] = useState('10');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [apiOnline, setApiOnline] = useState(true);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const t = copy[language];
  const ownedIds = useMemo(() => {
    try { return new Set<string>(JSON.parse(localStorage.getItem('nextgen-owned') || '[]')); }
    catch (reason) {
      console.error('Unable to read local request ownership', reason);
      return new Set<string>();
    }
  }, [modal]);
  const activeRequests = useMemo(() => requests.filter((request) => request.status !== 'HELPED'), [requests]);
  const filteredRequests = useMemo(() => {
    return requests.filter((request) => (tab === 'helped' ? request.status === 'HELPED' : request.status !== 'HELPED') && (filter === 'all' || request.category === filter))
      .sort((a, b) => Number(b.urgency === 'urgent') - Number(a.urgency === 'urgent') || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [filter, requests, tab]);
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
    const focusable = dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])');
    const previousFocus = document.activeElement as HTMLElement | null;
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
        body: JSON.stringify({ ...form, latitude: position[0], longitude: position[1], address: address || `${position[0].toFixed(5)}, ${position[1].toFixed(5)}` }),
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
  return (
    <div className="app-shell">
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
            <img src={assetUrl('nextgen-logo.jpeg')} alt="" className="brand-mark" />
            <span className="brand-copy"><strong>NEXT GEN</strong><small>{t.tagline}</small></span>
          </a>
          <nav className="main-nav" aria-label={language === 'fr' ? 'Navigation principale' : language === 'en' ? 'Main navigation' : 'التنقل الرئيسي'}>
            <a href="#help">{t.navHelp}</a><a href="#mission">{t.navAbout}</a><a href="#community">{t.navGallery}</a>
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
              <p>{t.heroText}</p>
              <div className="hero-actions"><a className="button button-gradient" href="#help"><HeartHandshake size={19} />{t.cta}<ArrowDown size={16} /></a><a className="button button-ghost" href="#requests">{t.seeMap}<Navigation size={17} /></a></div>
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
        <section className="workspace section-wrap" id="requests" aria-labelledby="feed-heading">
          <div className="section-heading workspace-heading">
            <div><span className="eyebrow">{t.navRequests}</span><h2 id="feed-heading">{language === 'fr' ? 'Un voisin a peut-être déjà la solution.' : language === 'en' ? 'A neighbour may already have the answer.' : 'قد يكون لدى أحد الجيران الحل.'}</h2><p>{activeRequests.length.toLocaleString(language === 'ar' ? 'ar-TN' : language === 'en' ? 'en-US' : 'fr-FR')} {t.active} · {filteredRequests.length.toLocaleString(language === 'ar' ? 'ar-TN' : language === 'en' ? 'en-US' : 'fr-FR')} {t.results}</p></div>
            <a className="text-link" href="#help">{t.cta}<ArrowDown size={16} /></a>
          </div>
          <div className="workspace-layout">
            <div className="feed-panel">
              <div className="feed-topline"><div className="feed-tabs" role="tablist" aria-label={t.navRequests}><button type="button" role="tab" aria-selected={tab === 'active'} className={tab === 'active' ? 'feed-tab selected' : 'feed-tab'} onClick={() => setTab('active')}>{t.activeTab}<span>{activeRequests.length}</span></button><button type="button" role="tab" aria-selected={tab === 'helped'} className={tab === 'helped' ? 'feed-tab selected' : 'feed-tab'} onClick={() => setTab('helped')}>{t.helpedTab}</button></div><button type="button" className="filter-button" onClick={() => document.getElementById('category-filter')?.focus()}><ChevronDown size={15} />{t.filters}</button></div>
              <div className="filter-row"><label htmlFor="category-filter">{t.category}</label><select id="category-filter" value={filter} onChange={(event) => setFilter(event.target.value as Category | 'all')}><option value="all">{t.allCategories}</option>{categories.map((category) => <option value={category} key={category}>{categoryName[category][language]}</option>)}</select></div>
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
        <section className="how-section">
          <div className="section-wrap how-inner"><div className="how-intro"><span className="eyebrow">{t.howWorks}</span><h2>{language === 'fr' ? 'Un peu d’entraide, en trois étapes.' : language === 'en' ? 'A little help, in three simple steps.' : 'مساعدة بسيطة في ثلاث خطوات.'}</h2><p>{t.notice}</p></div>
            <div className="steps"><article><span className="step-number">01</span><div className="step-icon"><MessageCircle size={23} /></div><h3>{t.howStep1}</h3></article><article><span className="step-number">02</span><div className="step-icon"><Users size={23} /></div><h3>{t.howStep2}</h3></article><article><span className="step-number">03</span><div className="step-icon"><Check size={23} /></div><h3>{t.howStep3}</h3></article></div>
          </div>
        </section>
        <section className="mission-section section-wrap" id="mission">
          <div className="mission-visual"><div className="mission-photo"><img src={assetUrl('photo-1.jpeg')} alt={t.galleryPhoto1} loading="lazy" /></div><div className="mission-quote"><span>“</span><p>{t.noPhoto}</p><small>— NEXT GEN</small></div><div className="mission-dots" /></div>
          <div className="mission-copy"><span className="eyebrow">{t.missionEyebrow}</span><h2>{t.missionTitle}</h2><p>{t.missionText}</p><ul><li><Check size={16} />{t.missionPoint1}</li><li><Check size={16} />{t.missionPoint2}</li></ul><a href="#help" className="text-link">{t.cta}<ArrowDown size={16} /></a></div>
        </section>
        <section className="community-section" id="community"><div className="section-wrap community-inner"><div className="section-heading community-heading"><div><span className="eyebrow">{t.galleryEyebrow}</span><h2>{t.galleryTitle}</h2><p>{t.galleryText}</p></div></div>
          <div className="gallery-grid">
            <article className="gallery-card"><img src={assetUrl('photo-2.jpeg')} alt={t.galleryPhoto1} loading="lazy" /><div className="gallery-caption"><span>{t.galleryPhoto1}</span><small>01 / 06</small></div></article>
            <article className="gallery-card"><img src={assetUrl('photo-3.jpeg')} alt={t.galleryPhoto2} loading="lazy" /><div className="gallery-caption"><span>{t.galleryPhoto2}</span><small>02 / 06</small></div></article>
            <article className="gallery-card"><img src={assetUrl('photo-4.jpeg')} alt={t.galleryPhoto3} loading="lazy" /><div className="gallery-caption"><span>{t.galleryPhoto3}</span><small>03 / 06</small></div></article>
            <article className="gallery-card"><img src={assetUrl('photo-5.jpeg')} alt={t.galleryPhoto4} loading="lazy" /><div className="gallery-caption"><span>{t.galleryPhoto4}</span><small>04 / 06</small></div></article>
            <article className="gallery-card"><img src={assetUrl('photo-6.jpeg')} alt={t.galleryPhoto5} loading="lazy" /><div className="gallery-caption"><span>{t.galleryPhoto5}</span><small>05 / 06</small></div></article>
            <article className="gallery-card"><img src={assetUrl('photo-7.jpeg')} alt={t.galleryPhoto6} loading="lazy" /><div className="gallery-caption"><span>{t.galleryPhoto6}</span><small>06 / 06</small></div></article>
          </div>
        </div></section>
        <section className="request-section" id="help"><div className="section-wrap request-layout"><div className="request-intro"><span className="eyebrow">{t.cta}</span><h2>{t.requestTitle}</h2><p>{t.requestText}</p><div className="privacy-note"><ShieldCheck size={21} /><span>{t.notice}</span></div><div className="request-support"><span className="support-icon"><HeartHandshake size={20} /></span><span><b>{t.community}</b><small>{t.people}</small></span></div></div>
          <form className="help-form" onSubmit={(event) => void publishRequest(event)}>
            <p className="form-required">{t.requiredFields}</p>
            <div className="form-row"><label>{t.fullName} <span>*</span><input required autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={language === 'fr' ? 'Nom et prénom' : language === 'en' ? 'Full name' : 'الاسم واللقب'} /></label><label>{t.phone} <span>*</span><input required autoComplete="tel" inputMode="tel" type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+216 20 000 000" /></label></div>
            <label>{t.category} <span>*</span><select required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as Category })}>{categories.map((category) => <option key={category} value={category}>{categoryName[category][language]}</option>)}</select></label>
            <label>{t.description} <span>*</span><span className="textarea-wrap"><textarea required rows={4} maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder={language === 'fr' ? 'Expliquez-nous ce qui vous aiderait…' : language === 'en' ? 'Tell us what would help you…' : 'أخبرنا كيف يمكننا مساعدتك…'} /><button className={`voice-button ${listening ? 'recording' : ''}`} type="button" onClick={toggleVoice} aria-label={listening ? t.speaking : t.microphone} title={listening ? t.speaking : t.microphone}><Mic size={18} /></button></span>{listening && <small className="field-hint" aria-live="polite">{t.speaking}</small>}</label>
            <fieldset className="urgency-field"><legend>{t.urgency} <span>*</span></legend><label className={`urgency-option ${form.urgency === 'normal' ? 'selected' : ''}`}><input type="radio" name="urgency" value="normal" checked={form.urgency === 'normal'} onChange={() => setForm({ ...form, urgency: 'normal' })} /><span className="urgency-dot normal-dot" />{t.normal}</label><label className={`urgency-option urgent-option ${form.urgency === 'urgent' ? 'selected' : ''}`}><input type="radio" name="urgency" value="urgent" checked={form.urgency === 'urgent'} onChange={() => setForm({ ...form, urgency: 'urgent' })} /><span className="urgency-dot urgent-dot" />{t.urgent}</label></fieldset>
            <div className="form-map-heading"><strong>{t.location} <span>*</span></strong><button type="button" className="location-button" onClick={useCurrentLocation}><LocateFixed size={16} />{t.locate}</button></div>
            <p className="field-hint">{locationMessage || t.mapPinHint}</p>
            <div className="form-map"><MapContainer center={position} zoom={14} scrollWheelZoom={false} className="pin-map"><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><MapClick onPick={choosePosition} /><RecenterMap position={position} /><Marker position={position} icon={userPin} draggable eventHandlers={{ dragend: (event) => { const point = (event.target as L.Marker).getLatLng(); choosePosition(point.lat, point.lng); } }} /></MapContainer><div className="address-chip"><MapPin size={14} />{address || 'Tunis, Tunisie'}</div></div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button button-gradient publish-button" disabled={loading}><Send size={17} />{loading ? (language === 'fr' ? 'Publication…' : language === 'en' ? 'Publishing…' : 'جارٍ النشر…') : t.publish}</button>
          </form>
        </div></section>
      </main>
      <footer className="site-footer"><div className="footer-inner"><a className="brand footer-brand" href="#top"><img src={assetUrl('nextgen-logo.jpeg')} alt="" className="brand-mark" /><span className="brand-copy"><strong>NEXT GEN</strong><small>{t.tagline}</small></span></a><p>{t.missionText}</p><div className="footer-bottom"><span>© {new Date().getFullYear()} NEXT GEN · Tunisie</span><span>{language === 'fr' ? 'Fait avec cœur, pour tous.' : language === 'en' ? 'Made with care, for everyone.' : 'صُنع بمحبة، للجميع.'} <span aria-hidden="true">♡</span></span></div></div></footer>
      <div className="sr-only" aria-live="polite">{notice}</div>
      {notice && <div className="toast" role="status"><Check size={18} />{notice}<button type="button" onClick={() => setNotice('')} aria-label={t.close}><X size={17} /></button></div>}
      {modal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialog-close" type="button" onClick={() => setModal(null)} aria-label={t.close}><X size={20} /></button>
        {modal.type === 'success' && <><div className="dialog-icon success-icon"><Check size={26} /></div><span className="eyebrow">{t.confirmation}</span><h2 id="dialog-title">{t.requestSent}</h2><p>{t.confirmText}</p><div className="confirmation-code">{modal.code}</div><button type="button" className="button button-gradient dialog-action" onClick={() => setModal(null)}>{t.close}</button></>}
        {modal.type === 'code' && modal.request && <><div className="dialog-icon"><ShieldCheck size={25} /></div><span className="eyebrow">{t.confirmation}</span><h2 id="dialog-title">{t.ownResolved}</h2><p>{t.confirmText}</p><form onSubmit={(event) => { event.preventDefault(); void changeStatus(modal.request!, 'HELPED', { code: codeInput }); }}><label>{t.confirmCode}<input autoFocus required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={codeInput} onChange={(event) => setCodeInput(event.target.value.replace(/\D/g, '').slice(0, 4))} placeholder={t.codePlaceholder} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="button button-gradient dialog-action">{t.verify}</button></form></>}
        {modal.type === 'volunteer' && modal.request && <><div className="dialog-icon"><HeartHandshake size={25} /></div><span className="eyebrow">{t.volunteerModal}</span><h2 id="dialog-title">{t.arrive}</h2><p>{modal.request.address}</p><form onSubmit={(event) => { event.preventDefault(); void changeStatus(modal.request!, 'HELPER_ON_THE_WAY', { helperName, eta: Number(eta) }); }}><label>{t.helperName}<input required maxLength={50} autoFocus value={helperName} onChange={(event) => setHelperName(event.target.value)} /></label><label>{t.eta}<span className="minutes-input"><input type="number" min="1" max="240" required value={eta} onChange={(event) => setEta(event.target.value)} /><span>{t.minutes}</span></span></label>{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="button button-gradient dialog-action">{t.send}</button></form></>}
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
    <div className="request-meta"><span><MapPin size={14} />{request.address}</span>{distance !== undefined && request.status !== 'HELPED' && <span><Navigation size={13} />{distance.toFixed(1)} km {t.fromYou}</span>}{request.status === 'HELPER_ON_THE_WAY' && request.helperName && <span><HeartHandshake size={14} />{request.helperName}{request.eta ? ` · ${request.eta} ${t.minutes}` : ''}</span>}</div>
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
