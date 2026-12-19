/** Arabic interface text, keyed by the English source text used in components.
 * Missing keys fall back to English. Brand names, index names (NDVI, NIR…),
 * units and coordinates are intentionally left untranslated. */
export const arabic: Record<string, string> = {
  Notifications: "الإشعارات",
  "Notifications, {count} unread": "الإشعارات، {count} غير مقروءة",
  "1 palm marked": "تم تحديد نخلة واحدة",
  "{count} palms marked": "عدد النخيل المحدد {count}",
  // Assisted palm registration
  "Waiting for the image to load. You can dismiss suggestions and mark palms manually.":
    "جارٍ تحميل الصورة. يمكنك تجاهل الاقتراحات وتحديد النخيل يدوياً.",
  "Select a suggestion to check its radius, accept it or reject it.":
    "اختر نخلة مقترحة للتحقق من نصف قطر تاجها وقبولها أو رفضها.",
  "Review suggestions ({count})": "مراجعة الاقتراحات ({count})",
  "Detect palms": "اكتشاف النخيل",
  "Detect palms automatically": "اكتشاف النخيل تلقائياً",
  "Mark manually": "تحديد يدوي",
  "Check the orange circles before accepting them.":
    "راجع الدوائر البرتقالية قبل اعتمادها.",
  "Scanning map…": "جارٍ فحص الخريطة…",
  "Cancel scan": "إلغاء الفحص",
  "Move the map over the farm and try again.":
    "حرّك الخريطة إلى المزرعة وحاول مجدداً.",
  "Zoom out to include more of the farm.":
    "صغّر الخريطة لتشمل جزءاً أكبر من المزرعة.",
  "Zoom in on a smaller part of the farm.":
    "كبّر الخريطة للتركيز على جزء أصغر من المزرعة.",
  "Wait for the map to load, then try again.":
    "انتظر تحميل الخريطة، ثم حاول مجدداً.",
  "Satellite imagery couldn’t load. Try again or mark palms manually.":
    "تعذّر تحميل صور الأقمار الصناعية. حاول مجدداً أو حدّد النخيل يدوياً.",
  "Today’s scan limit has been reached. Mark palms manually.":
    "تم بلوغ حد الفحص اليومي. حدّد النخيل يدوياً.",
  "Scan failed. Zoom in and try again or mark palms manually.":
    "تعذّر الفحص. كبّر الخريطة وحاول مجدداً أو حدّد النخيل يدوياً.",
  "Scan the part of the farm visible on the map.":
    "افحص الجزء الظاهر من المزرعة على الخريطة.",
  "Scan the visible part of your farm or mark palms by hand.":
    "افحص الجزء الظاهر من مزرعتك أو حدّد النخيل يدوياً.",
  "No new palms found. Zoom in or mark them by hand.":
    "لم يُكتشف نخيل جديد. كبّر الخريطة أو حدّد النخيل يدوياً.",
  "All detected palms are already marked.": "جميع النخيل المكتشف محدّد مسبقاً.",
  "Review complete. Save to keep your changes.":
    "اكتملت المراجعة. احفظ التغييرات.",
  "Choose Detect palms to scan the visible part of your farm. Review the orange circles, correct their size and add any missed palms by hand. Save to update your farm.":
    "اختر «اكتشاف النخيل» لفحص الجزء الظاهر من مزرعتك. راجع الدوائر البرتقالية وعدّل حجمها وأضف النخيل المتبقي يدوياً، ثم احفظ التغييرات.",
  "The demo supports up to 300 palms per farm.":
    "يمكن تحديد 300 نخلة لكل مزرعة في النسخة التجريبية.",
  "Review visually": "راجع بصرياً",
  "Accept all visible": "قبول كل ما يظهر على الخريطة",
  "Dismiss remaining": "تجاهل الباقي",
  "Suggestion {number}": "اقتراح {number}",
  "Clear image": "إزالة الصورة",
  "Image overlay · check suggestions against this image":
    "طبقة الصورة · تحقق من الاقتراحات بمقارنتها بهذه الصورة",
  "Suggested palm": "نخلة مقترحة",
  "model confidence": "ثقة النموذج",
  "Accept palm": "قبول النخلة",
  Reject: "رفض",
  "The reference map could not load. You can still review your image.":
    "تعذّر تحميل الخريطة المرجعية. لا يزال بإمكانك مراجعة صورتك.",
  "Detection is unavailable. Try again or mark palms manually.":
    "خدمة تحديد النخيل غير متاحة. حاول مرة أخرى أو حدّد النخيل يدوياً.",
  "Choose a GeoTIFF up to 40 MB.":
    "اختر ملف GeoTIFF بحجم لا يتجاوز 40 ميغابايت.",
  "Palm suggestions could not be generated. Try again.":
    "تعذّر اقتراح مواقع النخيل. حاول مرة أخرى.",
  "Bring the suggestions into view and wait for the image to load.":
    "حرّك الخريطة لإظهار الاقتراحات وانتظر تحميل الصورة.",
  "A farm can contain up to 10,000 palms. Review the remaining suggestions.":
    "الحد الأقصى للمزرعة 10,000 نخلة. راجع الاقتراحات المتبقية.",
  "These suggestions overlap existing palms or the farm is full.":
    "هذه الاقتراحات تتداخل مع نخيل محدد مسبقاً أو بلغت المزرعة الحد الأقصى.",
  "Accept, reject, or dismiss the remaining suggestions before saving.":
    "اقبل الاقتراحات المتبقية أو ارفضها أو تجاهلها قبل الحفظ.",
  "The file is not a readable GeoTIFF": "تعذّرت قراءة الملف بصيغة GeoTIFF",
  "Upload a georeferenced GeoTIFF with a valid CRS":
    "ارفع ملف GeoTIFF بنظام إحداثيات جغرافية صالح",
  "The GeoTIFF must have 8-bit RGB in bands 1, 2 and 3":
    "يجب أن تحتوي النطاقات الثلاثة الأولى على ألوان RGB بعمق 8 بت",
  "GeoTIFF bands 1, 2 and 3 are not marked as RGB":
    "النطاقات الثلاثة الأولى غير معرّفة كألوان RGB",
  "The image does not overlap the selected farm area":
    "الصورة لا تتقاطع مع منطقة المزرعة المحددة",
  "Image exceeds 40 megapixels; split it into farm-sized images":
    "تتجاوز الصورة 40 ميغابكسل. قسّمها إلى صور أصغر.",
  "Image coordinates cannot be transformed to WGS84":
    "تعذّر تحويل إحداثيات الصورة إلى WGS84",
  "Farm area needs too many detector tiles; split the image":
    "مساحة الصورة كبيرة جداً للكشف عن النخيل. قسّمها إلى صور أصغر.",
  "Farm area needs too many review tiles; split the image":
    "مساحة الصورة كبيرة جداً للمراجعة. قسّمها إلى صور أصغر.",
  "No usable RGB pixels inside this farm":
    "لا توجد بيانات ألوان صالحة داخل المزرعة",
  "The source file has changed or is missing; import a new acquisition":
    "تغيّر الملف الأصلي أو فُقد. استورد صورة جديدة.",
  "This acquisition has not been imported": "لم يتم استيراد هذه الصورة",
  "Choose a multispectral image with mapped red, green and blue bands":
    "اختر صورة متعددة الأطياف بنطاقات محددة للأحمر والأخضر والأزرق",
  "Finish or cancel the current circle before saving.":
    "أكمل الدائرة الحالية أو ألغها قبل الحفظ.",
  "Mark the palm inside your chosen farm area.":
    "حدّد النخلة داخل منطقة المزرعة المختارة.",
  "Choose a palm inside the outlined farm area.":
    "اختر نخلة داخل حدود المزرعة.",
  "Choose a crown radius between 0.5 and 20 metres. Zoom in to mark the edge accurately.":
    "اختر نصف قطر بين 0.5 و20 متراً. كبّر الخريطة لتحديد الحافة بدقة.",
  "There is already a palm at this center. Select its marker to adjust the radius.":
    "توجد نخلة هنا بالفعل. اختر علامتها لتعديل نصف القطر.",
  "A farm can contain up to 10,000 marked palms.":
    "يمكن تحديد 10,000 نخلة كحد أقصى في المزرعة.",

  // Language
  "Switch language to {language}": "تغيير اللغة إلى {language}",

  // Workspace shell
  "A CLOSER CONNECTION TO YOUR LAND": "صلة أقرب بأرضك",
  "OBSERVE. UNDERSTAND. CARE.": "راقب. افهم. اعتنِ.",
  "YOUR FARM RECORDS": "سجلات مزرعتك",
  "MAKE THIS LAND YOURS": "اجعل هذه الأرض أرضك",
  "{count} palms": "{count} نخلة",
  "{count} mapped": "{count} على الخريطة",
  "Skip to farm workspace": "الانتقال إلى مساحة عمل المزرعة",
  "Workspace navigation": "التنقل في مساحة العمل",
  "PALM home": "الصفحة الرئيسية لـ PALM",
  "Farm map": "خريطة المزرعة",
  Explore: "استكشاف",
  "Open palm directory": "فتح دليل النخيل",
  Palms: "النخيل",
  "Palm care": "رعاية النخيل",
  Care: "الرعاية",
  "About this workspace": "عن مساحة العمل",
  Guide: "الدليل",
  "PALM workspace": "مساحة عمل PALM",
  PALM: "PALM",
  INTELLIGENCE: "INTELLIGENCE",
  Workspace: "مساحة العمل",
  "Farm explorer": "مستكشف المزرعة",
  "Demo layout": "تخطيط تجريبي",
  "Workspace guide": "دليل مساحة العمل",
  "Your farm,": "مزرعتك،",
  "in focus.": "بوضوح.",
  "A little closer.": "أقرب قليلًا.",
  "A little clearer.": "أوضح قليلًا.",
  "Choose farm": "اختر المزرعة",
  "Your farm": "مزرعتك",
  "Edit palms": "تعديل النخيل",
  "Register farm": "تسجيل مزرعة",
  "Fit farm": "عرض المزرعة كاملة",
  "Workspace view": "عرض مساحة العمل",
  "Farm exploration": "استكشاف المزرعة",
  "Inspection priorities": "أولويات الفحص",
  palms: "نخلة",
  "Clear map priority filter": "إزالة تصفية الأولوية من الخريطة",
  "Liwa · Al Dhafra, Abu Dhabi": "ليوا · الظفرة، أبوظبي",
  "Registered farm boundary": "حدود المزرعة المسجلة",
  "Preparing your map": "جارٍ تجهيز الخريطة",
  "Imagery is unavailable. Your field map and palm records are still here.":
    "صور الأقمار الصناعية غير متاحة. خريطة الحقل وسجلات النخيل لا تزال متوفرة.",

  // Map
  "Reset map north": "إعادة اتجاه الخريطة إلى الشمال",
  "Zoom in": "تكبير",
  "Zoom out": "تصغير",
  "Fit farm to map": "ملاءمة المزرعة للخريطة",
  "Map layers": "طبقات الخريطة",
  "Close map layers": "إغلاق طبقات الخريطة",
  "Palm labels": "أسماء النخيل",
  "Crown outlines": "حدود التيجان",
  "Outlines use recorded radii. Estimated dimensions remain estimates.":
    "تعتمد الحدود على أنصاف الأقطار المسجلة. الأبعاد التقديرية تبقى تقديرية.",
  "Map view": "عرض الخريطة",
  Field: "الحقل",
  Satellite: "القمر الصناعي",
  "Demo palm": "نخلة تجريبية",
  "Registered palm": "نخلة مسجلة",
  "Demo boundary": "حدود تجريبية",
  "Farm boundary": "حدود المزرعة",
  "View records": "عرض السجلات",
  "Esri satellite imagery · date unknown":
    "صور Esri الفضائية · التاريخ غير معروف",
  "Field view · registered coordinates": "عرض الحقل · الإحداثيات المسجلة",
  "Farm summary": "ملخص المزرعة",
  "demo palms": "نخلة تجريبية",
  "mapped palms": "نخلة على الخريطة",
  ha: "هكتار",
  "demo area": "مساحة تجريبية",
  "farm area": "مساحة المزرعة",
  "{count} palms screened": "تم فحص {count} نخلة",
  " · update needed": " · يلزم التحديث",
  "Ready to screen": "جاهزة للفحص",
  "Refresh farm records": "تحديث سجلات المزرعة",
  "Close palm panel": "إغلاق لوحة النخلة",
  "Select palm {label}": "اختيار النخلة {label}",
  "Interactive farm map. Use arrow keys to pan, plus or minus to zoom, or select a palm from the directory.":
    "خريطة تفاعلية للمزرعة. استخدم مفاتيح الأسهم للتحريك، وزر الزائد أو الناقص للتكبير والتصغير، أو اختر نخلة من الدليل.",

  // Empty / loading / welcome
  "Bringing your farm into view.": "جارٍ عرض مزرعتك.",
  "Loading your farm and palm records…": "جارٍ تحميل سجلات المزرعة والنخيل…",
  "Your farm will be right here.": "ستظهر مزرعتك هنا.",
  "We couldn’t reach your farm records. Check your connection and try again.":
    "تعذّر الوصول إلى سجلات مزرعتك. تحقق من الاتصال ثم حاول مرة أخرى.",
  "Try again": "حاول مرة أخرى",
  "YOUR LAND. YOUR PALMS.": "أرضك. نخيلك.",
  "Bring your farm into focus.": "اجعل مزرعتك أوضح.",
  "Choose your farm’s location, set its monitoring area, and circle your palms. This map will show exactly what you register.":
    "اختر موقع مزرعتك، وحدد منطقة المراقبة، وارسم دوائر حول نخيلك. ستعرض هذه الخريطة ما تسجله بالضبط.",
  "Register your first farm": "سجّل مزرعتك الأولى",
  "Locate your farm": "حدد موقع مزرعتك",
  "Choose an area": "اختر منطقة",
  "Mark your palms": "حدد نخيلك",
  "Farm center supplied · boundary & palms are demo records":
    "تم تزويد مركز المزرعة · الحدود والنخيل سجلات تجريبية",
  "Demonstration workspace · synthetic records":
    "مساحة عمل تجريبية · سجلات مصطنعة",
  "Farmer workspace": "مساحة عمل المزارع",
  "About this view": "عن هذا العرض",
  "Dismiss notice": "إغلاق التنبيه",
  "Your farm and palm markings are saved. This view now uses your registered records.":
    "تم حفظ مزرعتك وتحديدات النخيل. يستخدم هذا العرض الآن سجلاتك المسجلة.",

  // Guide dialog
  "YOUR FARM EXPLORER": "مستكشف مزرعتك",
  "Close workspace guide": "إغلاق دليل مساحة العمل",
  "A clear view.": "رؤية واضحة.",
  "An honest picture.": "صورة صادقة.",
  "Explore the farm boundary and the permanent record of every mapped palm.":
    "استكشف حدود المزرعة والسجل الدائم لكل نخلة على الخريطة.",
  "Your farm’s location": "موقع مزرعتك",
  "Register a farm using decimal or degrees/minutes/seconds coordinates. Choose a monitoring area, then mark each palm’s center and crown. Saved boundaries, positions, radii and IDs are loaded from your farm records. Use Edit palms to continue marking or adjust a circle.":
    "سجّل مزرعة باستخدام إحداثيات عشرية أو بالدرجات/الدقائق/الثواني. اختر منطقة مراقبة، ثم حدد مركز كل نخلة وتاجها. تُحمَّل الحدود والمواقع وأنصاف الأقطار والمعرّفات المحفوظة من سجلات مزرعتك. استخدم «تعديل النخيل» لمتابعة التحديد أو تعديل دائرة.",
  "Choose your perspective": "اختر طريقة العرض",
  "Field view shows stored geometry. Satellite view uses Esri World Imagery, not Google Earth. Its date is unknown; it is separate from the multispectral acquisition for analysis.":
    "يعرض عرض الحقل الأشكال المحفوظة. يستخدم عرض القمر الصناعي صور Esri العالمية وليس Google Earth. تاريخها غير معروف، وهي منفصلة عن الصور متعددة الأطياف المستخدمة في التحليل.",
  "Mapped doesn’t mean healthy": "وجودها على الخريطة لا يعني أنها سليمة",
  "Markers show registered locations. Crown outlines use recorded radii. Health findings will appear only after analysis. Demo coordinates and dimensions are synthetic.":
    "تُظهر العلامات المواقع المسجلة، وتعتمد حدود التيجان على أنصاف الأقطار المسجلة. لن تظهر نتائج الصحة إلا بعد التحليل. الإحداثيات والأبعاد التجريبية مصطنعة.",
  "Use the directory to find a palm, or select a marker. Arrow keys pan the map; + / − zoom.":
    "استخدم الدليل للعثور على نخلة، أو اختر علامة. مفاتيح الأسهم تحرك الخريطة، و + / − للتكبير والتصغير.",
  "Back to my farm": "العودة إلى مزرعتي",

  // Registration
  "This area would leave a marked palm outside. Keep all palms inside the boundary, or remove those markings first.":
    "هذه المنطقة ستترك نخلة محددة خارجها. أبقِ جميع النخيل داخل الحدود، أو احذف تلك التحديدات أولًا.",
  "FARM REGISTRATION": "تسجيل المزرعة",
  "Registration progress": "تقدم التسجيل",
  "Farm area": "مساحة المزرعة",
  "Mark palms": "تحديد النخيل",
  "Close registration": "إغلاق التسجيل",
  "Start with": "ابدأ",
  "your land.": "بأرضك.",
  "Every palm,": "كل نخلة،",
  "in its place.": "في مكانها.",
  "Locate your farm and choose the area you want to monitor.":
    "حدد موقع مزرعتك واختر المنطقة التي تريد مراقبتها.",
  "Zoom in, mark each palm’s center, then click the edge of its crown.":
    "كبّر الخريطة، وحدد مركز كل نخلة، ثم انقر على حافة تاجها.",
  "Farm name": "اسم المزرعة",
  "e.g. Al Dhafra date farm": "مثال: مزرعة تمور الظفرة",
  "Farm coordinates": "إحداثيات المزرعة",
  "Latitude, longitude · decimal or degrees/minutes/seconds":
    "خط العرض، خط الطول · عشري أو درجات/دقائق/ثوانٍ",
  "Find on map": "البحث على الخريطة",
  "Monitoring area": "منطقة المراقبة",
  "km²": "كم²",
  "m²": "م²",
  About: "حوالي",
  "metres. Click the map or drag the center to move the square.":
    "متر. انقر على الخريطة أو اسحب المركز لتحريك المربع.",
  Inspect: "فحص",
  "Center placed. Click the crown’s edge, or set a radius below.":
    "تم تحديد المركز. انقر على حافة التاج، أو حدد نصف القطر أدناه.",
  "Click a palm’s center on the map. Drag to pan; scroll or pinch to zoom.":
    "انقر على مركز النخلة في الخريطة. اسحب للتحريك، ومرّر أو اقرص للتكبير.",
  "Select a marked palm to adjust its radius or remove it.":
    "اختر نخلة محددة لتعديل نصف قطرها أو حذفها.",
  "New palm": "نخلة جديدة",
  "Circle in progress": "جارٍ رسم الدائرة",
  "Manual marking": "تحديد يدوي",
  "Crown radius": "نصف قطر التاج",
  "Decrease crown radius": "تقليل نصف قطر التاج",
  "m diameter": "م قطرًا",
  "Increase crown radius": "زيادة نصف قطر التاج",
  "Estimated from imagery · not a field measurement":
    "تقدير من الصور · ليس قياسًا ميدانيًا",
  "Add palm": "إضافة نخلة",
  "Cancel circle": "إلغاء الدائرة",
  "Remove marking": "حذف التحديد",
  "Your marked palms": "النخيل التي حددتها",
  "Your first palm starts on the map.": "ابدأ بتحديد أول نخلة على الخريطة.",
  "Only trees you mark will appear here.": "ستظهر هنا فقط الأشجار التي تحددها.",
  "Review {label}": "مراجعة {label}",
  "Continue to palms": "المتابعة إلى النخيل",
  "Saving your farm…": "جارٍ حفظ مزرعتك…",
  "Save changes": "حفظ التغييرات",
  "Save farm": "حفظ المزرعة",
  "Save farm & 1 palm": "حفظ المزرعة ونخلة واحدة",
  "Save farm & {count} palms": "حفظ المزرعة و{count} نخلة",
  "Coordinates, circles and permanent IDs are saved together.":
    "تُحفظ الإحداثيات والدوائر والمعرّفات الدائمة معًا.",
  "You can save the area now and add palms later.":
    "يمكنك حفظ المنطقة الآن وإضافة النخيل لاحقًا.",
  "Choose your farm and palms": "اختر مزرعتك ونخيلك",
  "Selected monitoring area": "منطقة المراقبة المحددة",
  "Zoom registration map in": "تكبير خريطة التسجيل",
  "Zoom registration map out": "تصغير خريطة التسجيل",
  "Fit selected farm area": "ملاءمة منطقة المزرعة المحددة",
  "Mark palm at map center": "تحديد نخلة في مركز الخريطة",
  "Esri satellite imagery · acquisition date unknown":
    "صور Esri الفضائية · تاريخ الالتقاط غير معروف",
  "Keep working on your farm?": "هل تريد متابعة العمل على مزرعتك؟",
  "Your unsaved markings will be discarded if you leave.":
    "ستُحذف التحديدات غير المحفوظة إذا غادرت.",
  "Keep editing": "متابعة التعديل",
  "Discard changes": "تجاهل التغييرات",
  "Farm center. Drag to move the selected area.":
    "مركز المزرعة. اسحب لتحريك المنطقة المحددة.",
  "Edit palm {label}": "تعديل النخلة {label}",
  "Registration map. Use arrow keys to pan and plus or minus to zoom. Use the map center button to place a palm with the keyboard.":
    "خريطة التسجيل. استخدم مفاتيح الأسهم للتحريك، والزائد أو الناقص للتكبير والتصغير. استخدم زر مركز الخريطة لوضع نخلة باستخدام لوحة المفاتيح.",
  "The map needs WebGL to start. Reopen this page in a browser with WebGL enabled.":
    "تحتاج الخريطة إلى WebGL لتعمل. افتح هذه الصفحة في متصفح يدعم WebGL.",
  "Satellite imagery could not load. Check your connection before marking palms.":
    "تعذّر تحميل صور الأقمار الصناعية. تحقق من الاتصال قبل تحديد النخيل.",

  // Palm panel
  "Palm records": "سجلات النخيل",
  "All palms": "كل النخيل",
  "YOUR FARM AT A GLANCE": "مزرعتك في لمحة",
  "Palm navigation": "التنقل بين النخيل",
  "Previous palm": "النخلة السابقة",
  "Next palm": "النخلة التالية",
  "Close palm records": "إغلاق سجلات النخيل",
  Palm: "النخلة",
  "Locate on map": "تحديد على الخريطة",
  Locate: "تحديد الموقع",
  "Sample record": "سجل نموذجي",
  "Crown not measured": "التاج غير مقاس",
  "Palm detail sections": "أقسام تفاصيل النخلة",
  Overview: "نظرة عامة",
  "Palm record": "سجل النخلة",
  Method: "المنهجية",
  "View investigations": "عرض التحقيقات",
  LOCATION: "الموقع",
  WGS84: "WGS84",
  "Coordinates copied": "تم نسخ الإحداثيات",
  "Copy coordinates": "نسخ الإحداثيات",
  "Copied to clipboard": "تم النسخ",
  "Select the coordinates to copy them.": "حدد الإحداثيات لنسخها.",
  "Not recorded": "غير مسجل",
  "Mapped crown area": "مساحة التاج على الخريطة",
  Measurement: "القياس",
  Variety: "الصنف",
  Age: "العمر",
  "RECORD ID": "معرّف السجل",
  "Find this palm on the map": "اعثر على هذه النخلة في الخريطة",
  "Palm inspection queue": "قائمة فحص النخيل",
  "Find a palm…": "ابحث عن نخلة…",
  "Search palms": "البحث في النخيل",
  "Clear palm search": "مسح البحث",
  "All palms · priority order": "كل النخيل · حسب الأولوية",
  results: "نتيجة",
  "Registered palms": "النخيل المسجلة",
  "Not screened": "لم تُفحص",
  "Crown size not recorded": "حجم التاج غير مسجل",
  "No matching palms": "لا توجد نخيل مطابقة",
  "No palms registered yet": "لا توجد نخيل مسجلة بعد",
  "Try another label or priority filter.": "جرّب اسمًا آخر أو أولوية مختلفة.",
  "Registered palms will appear here.": "ستظهر النخيل المسجلة هنا.",
  "Clear search": "مسح البحث",
  "Show all palms": "عرض كل النخيل",
  "These are sample records, not detected or surveyed trees.":
    "هذه سجلات نموذجية، وليست أشجارًا مكتشفة أو مسوحة.",
  "Priorities guide inspection. Record field observations before deciding on treatment.":
    "الأولويات ترشد الفحص. سجّل ملاحظاتك الميدانية قبل اتخاذ قرار العلاج.",

  // Measurements
  "Synthetic data": "بيانات مصطنعة",
  Multispectral: "متعدد الأطياف",
  "Analysis unavailable. Please retry.":
    "التحليل غير متاح. يرجى إعادة المحاولة.",
  "IMAGE MEASUREMENTS": "قياسات الصورة",
  "Loading measurements": "جارٍ تحميل القياسات",
  "The crown has changed.": "تغيّر التاج.",
  "Recalculate to measure its new position and size.":
    "أعد الحساب لقياس موقعه وحجمه الجديدين.",
  MEDIAN: "الوسيط",
  "Pixel range": "نطاق البكسلات",
  "No usable values for this crown.": "لا توجد قيم صالحة لهذا التاج.",
  "Choose index to inspect": "اختر المؤشر للفحص",
  "Inspect {index}": "فحص {index}",
  px: "بكسل",
  "Usable pixels": "البكسلات الصالحة",
  "Crown coverage": "تغطية التاج",
  "View calculation method": "عرض طريقة الحساب",
  "Saved locally": "محفوظ محليًا",
  "01 — FIRST ANALYSIS": "01 — التحليل الأول",
  "A closer look": "نظرة أقرب",
  "at this palm.": "إلى هذه النخلة.",
  "Calculate measurements from the imagery inside your saved crown.":
    "احسب القياسات من الصور داخل التاج المحفوظ.",
  "CALCULATION METHOD": "طريقة الحساب",
  "Loading source details…": "جارٍ تحميل تفاصيل المصدر…",
  "From pixels": "من البكسلات",
  "to measurements.": "إلى القياسات.",
  "Each index is calculated per usable crown pixel. The overview shows the median; the line shows the minimum and maximum.":
    "يُحسب كل مؤشر لكل بكسل صالح في التاج. تعرض النظرة العامة الوسيط، ويعرض الخط الحد الأدنى والأقصى.",
  "The stored measurements belong to an earlier crown. Recalculate to update them.":
    "القياسات المحفوظة تخص تاجًا سابقًا. أعد الحساب لتحديثها.",
  "Channel substitutions": "استبدال القنوات",
  NIR: "NIR",
  Red: "أحمر",
  Blue: "أزرق",
  Green: "أخضر",
  "Red edge": "الحافة الحمراء",
  "Average of red + green": "متوسط الأحمر + الأخضر",
  "RGB channels are normalized by 255. These estimates describe image colors, not measured infrared or palm health.":
    "تُطبَّع قنوات RGB بالقسمة على 255. هذه التقديرات تصف ألوان الصورة، وليست قياسًا للأشعة تحت الحمراء أو لصحة النخلة.",
  Mean: "المتوسط",
  "· SD": "· الانحراف المعياري",
  pixels: "بكسل",
  "Crown changed; recalculate first.": "تغيّر التاج، أعد الحساب أولًا.",
  "Soil adjustment L =": "معامل تعديل التربة L =",
  "Image source": "مصدر الصورة",
  Acquired: "تاريخ الالتقاط",
  "Date not supplied": "التاريخ غير متوفر",
  "Native resolution": "الدقة الأصلية",
  "Not supplied": "غير متوفر",
  "Display pixel": "بكسل العرض",
  "Quality notes": "ملاحظات الجودة",
  "Run the first calculation to see its source and method.":
    "شغّل الحساب الأول لترى مصدره وطريقته.",
  "Reload saved results": "إعادة تحميل النتائج المحفوظة",
  "Recalculate measurements for all palms": "إعادة حساب القياسات لكل النخيل",
  "Calculate measurements for all palms": "حساب القياسات لكل النخيل",
  Recalculate: "إعادة الحساب",
  "Calculate measurements": "حساب القياسات",
  "Sampling imagery": "جارٍ أخذ عينات الصورة",
  "All {count} palms": "كل النخيل ({count})",
  "Vegetation index": "مؤشر الغطاء النباتي",
  "Red-edge index": "مؤشر الحافة الحمراء",
  "Green vegetation index": "مؤشر الغطاء النباتي الأخضر",
  "Soil-adjusted index": "مؤشر معدَّل للتربة",

  // Screening
  "PALM SCREENING": "فحص النخيل",
  "Check your palms": "افحص نخل المزرعة",
  "{done} of {total} screened": "تم فحص {done} من {total}",
  "Missing readings for {count}.": "عدد النخيل دون قراءات كافية {count}.",
  "Find which palms to check first.":
    "تعرّف على النخيل الذي يحتاج إلى الفحص أولاً.",
  "RGB estimates": "تقديرات من الصور الملوّنة",
  "Satellite imagery": "صور الأقمار الصناعية",
  "Run screening to measure the image inside each palm crown.":
    "ابدأ الفحص لحساب القياسات من الصورة داخل تاج كل نخلة.",
  "Uses saved readings or satellite imagery":
    "باستخدام القراءات المحفوظة أو صور الأقمار الصناعية",
  "Retry screening": "أعد محاولة الفحص",
  "Some palms changed. Run screening again.": "تغيّرت بعض النخيل. أعد الفحص.",
  "Check the crown outline and try screening again.":
    "تحقق من حدود تاج النخلة ثم أعد الفحص.",
  "Watch this palm for changes in leaf colour.":
    "راقب أي تغيّر في لون سعف هذه النخلة.",
  "inspect first": "للفحص أولًا",
  "Start where attention matters.": "ابدأ حيث يلزم الاهتمام.",
  "No high-priority rules triggered.": "لم تنطبق أي قاعدة عالية الأولوية.",
  "Turn measurements into priorities.": "حوّل القياسات إلى أولويات.",
  "Screening not yet run": "لم يُجرَ الفحص بعد",
  "Screening palms…": "جارٍ فحص النخيل…",
  "Loading screening…": "جارٍ تحميل الفحص…",
  "Run screening again": "إعادة الفحص",
  "Screen my palms": "افحص نخيلي",
  "Uses your saved measurements": "يستخدم قياساتك المحفوظة",
  "Retry loading": "إعادة التحميل",
  "Some palms changed. Update their measurements, then run screening again.":
    "تغيّرت بعض النخيل. حدّث قياساتها ثم أعد الفحص.",
  "Inspection queue": "قائمة الفحص",
  All: "الكل",
  "Filter palms by screening priority": "تصفية النخيل حسب أولوية الفحص",
  "Experimental rules": "قواعد تجريبية",
  "Screening rules": "قواعد الفحص",
  "About this screening": "عن هذا الفحص",
  "Highest triggered priority wins. Insufficient data is never counted as passing.":
    "تُعتمد أعلى أولوية منطبقة. البيانات غير الكافية لا تُعد نجاحًا أبدًا.",
  "Ready for screening": "جاهزة للفحص",
  "Find out where this palm sits in the inspection queue.":
    "اعرف موقع هذه النخلة في قائمة الفحص.",
  Run: "تشغيل",
  "Palm screening result": "نتيجة فحص النخلة",
  "INSPECTION PRIORITY": "أولوية الفحص",
  "Why this result": "سبب هذه النتيجة",
  "{count} rules triggered": "{count} قواعد منطبقة",
  "What’s missing": "ما الناقص",
  Index: "المؤشر",
  "Value / rule": "القيمة / القاعدة",
  Result: "النتيجة",
  Triggered: "منطبقة",
  "Not triggered": "غير منطبقة",
  "NEXT STEP": "الخطوة التالية",
  "Locate this palm": "حدد موقع هذه النخلة",
  "Inspect first": "افحص أولًا",
  Watch: "للمتابعة",
  "No flag": "بلا تنبيه",
  "Needs data": "تحتاج بيانات",
  "high priority": "أولوية عالية",
  warning: "تحذير",
  screening: "الفحص",

  // Notifications
  "Could not open this update.": "تعذّر فتح هذا التحديث.",
  "YOUR FARM, CONNECTED": "مزرعتك، على اتصال",
  Updates: "التحديثات",
  "Close notifications": "إغلاق الإشعارات",
  "Recent updates": "آخر التحديثات",
  Unread: "غير مقروءة",
  Retry: "إعادة المحاولة",
  "You’re up to date.": "لا جديد لديك.",
  "New requests and findings will appear here.":
    "ستظهر الطلبات والنتائج الجديدة هنا.",
  "Showing the latest 200 updates.": "يتم عرض آخر 200 تحديث.",
  "Showing the latest 200 unread updates.": "يتم عرض آخر 200 تحديث غير مقروء.",

  // Conversation
  "Message not confirmed. Retry to check and save it safely.":
    "لم يتم تأكيد الرسالة. أعد المحاولة للتحقق منها وحفظها بأمان.",
  "Case conversation": "محادثة الحالة",
  Conversation: "المحادثة",
  messages: "رسائل",
  "Tell us what changed, answer a question, or ask about this palm. The investigator can check its records and update the next step.":
    "أخبرنا بما تغيّر، أو أجب عن سؤال، أو اسأل عن هذه النخلة. يمكن للمحقق مراجعة سجلاتها وتحديث الخطوة التالية.",
  "A little context can make a difference.": "قليل من التفاصيل قد يصنع فرقًا.",
  "Share what you’ve noticed in the field.": "شارك ما لاحظته في الحقل.",
  You: "أنت",
  Investigator: "المحقق",
  "This case is resolved. Its conversation is kept in the record.":
    "تم إغلاق هذه الحالة. تبقى محادثتها محفوظة في السجل.",
  "Message for this case": "رسالة لهذه الحالة",
  "Add a note or ask a question…": "أضف ملاحظة أو اطرح سؤالًا…",
  "Enter to send · Shift+Enter for a new line":
    "Enter للإرسال · Shift+Enter لسطر جديد",
  "Retry message": "إعادة إرسال الرسالة",
  "Send message": "إرسال الرسالة",
  "Message saved. The investigation and any reply appear in this case.":
    "تم حفظ الرسالة. يظهر التحقيق وأي رد في هذه الحالة.",

  // Care workspace
  "Could not refresh cases.": "تعذّر تحديث الحالات.",
  "FROM SIGNAL TO ACTION": "من الإشارة إلى الإجراء",
  "Sync cases and retry pending deliveries":
    "مزامنة الحالات وإعادة محاولة الإرسال المعلّق",
  "A closer look. A clearer next step.": "نظرة أقرب. خطوة تالية أوضح.",
  "Active cases": "حالات نشطة",
  "Need your input": "تحتاج ردّك",
  "Search care cases by palm": "البحث في حالات الرعاية حسب النخلة",
  Active: "نشطة",
  "Needs you": "تحتاجك",
  Resolved: "مغلقة",
  "Investigation cases": "حالات التحقيق",
  "Loading care records…": "جارٍ تحميل سجلات الرعاية…",
  "No matching palms.": "لا توجد نخيل مطابقة.",
  "No cases here yet.": "لا توجد حالات هنا بعد.",
  "Try another palm label.": "جرّب اسم نخلة آخر.",
  "Cases open when screening flags a palm for investigation.":
    "تُفتح الحالات عندما يشير الفحص إلى نخلة تحتاج تحقيقًا.",
  "Explore the farm": "استكشف المزرعة",
  "A field response will help move this forward.":
    "سيساعد ردّك من الحقل على التقدم.",
  "An investigation has been opened for this palm.":
    "تم فتح تحقيق لهذه النخلة.",
  "Saved farm records": "سجلات المزرعة المحفوظة",
  cases: "حالات",
  "EVERY PALM HAS A STORY": "لكل نخلة قصة",
  "From a signal": "من إشارة",
  to: "إلى",
  "better care.": "رعاية أفضل.",
  "Your measurements start the conversation.": "قياساتك تبدأ الحديث.",
  "What you see in the field helps complete it.": "وما تراه في الحقل يُكمله.",
  "Review a palm that needs you": "راجع نخلة تحتاجك",
  "Open latest case": "فتح آخر حالة",
  "Return to the farm": "العودة إلى المزرعة",
  "in progress": "قيد المتابعة",
  resolved: "مغلقة",
  "01 \u00a0 Detect": "01 \u00a0 الرصد",
  "02 \u00a0 Investigate": "02 \u00a0 التحقيق",
  "03 \u00a0 Act": "03 \u00a0 الإجراء",

  // Case states
  "Case opened": "تم فتح الحالة",
  "Reviewing evidence": "جارٍ مراجعة الأدلة",
  "Needs your input": "تحتاج ردّك",
  "Findings ready": "النتائج جاهزة",
  "More investigation needed": "يلزم مزيد من التحقيق",
  "Specialist recommended": "يُنصح بمختص",

  // Case detail
  "Could not load this case.": "تعذّر تحميل هذه الحالة.",
  "Could not complete this action.": "تعذّر إكمال هذا الإجراء.",
  "All cases": "كل الحالات",
  "Opening the palm’s story.": "جارٍ فتح قصة النخلة.",
  "This case couldn’t be opened.": "تعذّر فتح هذه الحالة.",
  "Locate palm": "تحديد موقع النخلة",
  INVESTIGATION: "التحقيق",
  Started: "بدأت في",
  "Case sections": "أقسام الحالة",
  Evidence: "الأدلة",
  History: "السجل",
  "Refresh case": "تحديث الحالة",
  "Your update is saved. Review is pending.":
    "تم حفظ تحديثك. المراجعة قيد الانتظار.",
  "AI review is waiting for the server’s OpenAI API key. Your evidence is saved.":
    "مراجعة الذكاء الاصطناعي بانتظار مفتاح OpenAI على الخادم. أدلتك محفوظة.",
  "The last review could not finish. You can safely try again.":
    "لم تكتمل المراجعة الأخيرة. يمكنك المحاولة مرة أخرى بأمان.",
  "The investigation will continue when its review completes.":
    "سيستمر التحقيق عند اكتمال المراجعة.",
  "Retry review": "إعادة المراجعة",
  "CASE COMPLETE": "اكتملت الحالة",
  "Case resolved": "تم إغلاق الحالة",
  "This investigation has been marked as handled.":
    "تم اعتبار هذا التحقيق منتهيًا.",
  "One thing to check": "أمر واحد للتحقق منه",
  "Why this helps": "لماذا يفيد هذا",
  "The case is saved. Refresh to check for its next step.":
    "تم حفظ الحالة. حدّث الصفحة لمعرفة الخطوة التالية.",
  Refresh: "تحديث",
  "Continue conversation": "متابعة المحادثة",
  "Add a photo or note": "إضافة صورة أو ملاحظة",
  "Findings & earlier advice": "النتائج والنصائح السابقة",
  "Latest alert": "آخر تنبيه",
  "Earlier alert": "تنبيه سابق",
  Unconfirmed: "غير مؤكد",
  "What we know": "ما نعرفه",
  "Possible explanations": "تفسيرات محتملة",
  "What this finding can and can’t tell us":
    "ما يمكن وما لا يمكن أن تخبرنا به هذه النتيجة",
  "Investigation activity": "نشاط التحقيق",
  "What I checked": "ما تحققت منه",
  "All taken care of?": "هل تمت معالجة كل شيء؟",
  "Resolve case": "إغلاق الحالة",
  "Field evidence": "الأدلة الميدانية",
  "Saved with this palm": "محفوظة مع هذه النخلة",
  "The field story starts here.": "قصة الحقل تبدأ من هنا.",
  "Answer the request in Overview to add a photo or observation.":
    "أجب عن الطلب في «نظرة عامة» لإضافة صورة أو ملاحظة.",
  "View request": "عرض الطلب",
  "Open original evidence photo": "فتح صورة الدليل الأصلية",
  "Palm evidence submitted {date}": "دليل النخلة المرسل في {date}",
  "Field photo": "صورة ميدانية",
  "Field observation": "ملاحظة ميدانية",
  "Unable to provide": "تعذّر التقديم",
  Delivered: "تم التسليم",
  "Saved · delivery pending": "محفوظ · بانتظار التسليم",
  "Not accepted": "غير مقبول",
  "Photo submitted without a note.": "تم إرسال الصورة دون ملاحظة.",
  "Your response is saved. Retry delivery when the service is available.":
    "تم حفظ ردّك. أعد محاولة التسليم عند توفر الخدمة.",
  "Retry delivery": "إعادة محاولة التسليم",
  "Original measurements": "القياسات الأصلية",
  Recorded: "تاريخ التسجيل",
  "Source not recorded": "المصدر غير مسجل",
  " · Measurements need updating": " · القياسات تحتاج إلى تحديث",
  "Why it was flagged": "سبب التنبيه",
  "{index} {value} crossed the {priority} threshold ({threshold}).":
    "تجاوز {index} بقيمة {value} حدّ {priority} ({threshold}).",
  "These measurements belong to this flag and stay unchanged when the farm is processed again.":
    "تخص هذه القياسات هذا التنبيه، ولا تتغير عند إعادة معالجة المزرعة.",
  "Case history": "سجل الحالة",
  "Newest first": "الأحدث أولًا",
  "Screening flag snapshots ·": "لقطات تنبيهات الفحص ·",
  "Measurements unavailable": "القياسات غير متاحة",
  "· version": "· الإصدار",
  "Cancel resolution": "إلغاء الإغلاق",
  "Close the loop.": "أغلق الحالة.",
  "Mark Palm": "اعتبار حالة النخلة",
  "’s case as handled. Its findings and evidence will stay in the record. Open evidence requests will close.":
    " منتهية. ستبقى نتائجها وأدلتها في السجل، وستُغلق طلبات الأدلة المفتوحة.",
  "What was done?": "ما الذي تم القيام به؟",
  "(optional)": "(اختياري)",
  "Record the action taken in the field…": "سجّل الإجراء الذي اتُّخذ في الحقل…",
  "Close this dialog and review the updated case before retrying.":
    "أغلق هذه النافذة وراجع الحالة المحدثة قبل إعادة المحاولة.",
  "Mark as resolved": "اعتبارها منتهية",

  // Camera
  "Camera access wasn’t allowed. Allow camera access in your browser, use your phone’s camera picker, or upload a photo.":
    "لم يُسمح بالوصول إلى الكاميرا. اسمح بذلك في متصفحك، أو استخدم كاميرا هاتفك، أو ارفع صورة.",
  "No camera is available right now. Try your phone’s camera picker, or close this and upload a photo.":
    "لا تتوفر كاميرا الآن. جرّب كاميرا هاتفك، أو أغلق هذه النافذة وارفع صورة.",
  "Photograph your palm.": "صوّر نخلتك.",
  "Close camera": "إغلاق الكاميرا",
  "Live camera view": "عرض الكاميرا المباشر",
  "Allow camera access to see your palm here.":
    "اسمح بالوصول إلى الكاميرا لرؤية نخلتك هنا.",
  "Keep the whole crown in frame. You can review or retake the photo before sending.":
    "اجعل التاج كاملًا داخل الإطار. يمكنك مراجعة الصورة أو إعادة التقاطها قبل الإرسال.",
  "Phone camera photo": "صورة من كاميرا الهاتف",
  "Use phone camera": "استخدام كاميرا الهاتف",
  "Capture photo": "التقاط صورة",

  // Evidence form
  "Choose one of the accepted response types.":
    "اختر أحد أنواع الردود المقبولة.",
  "Choose a photo of this palm first.": "اختر صورة لهذه النخلة أولًا.",
  "Saving photo…": "جارٍ حفظ الصورة…",
  "Add a short note before sending.": "أضف ملاحظة قصيرة قبل الإرسال.",
  "Sending response…": "جارٍ إرسال الرد…",
  "This response was not accepted. Check the current request and send a corrected response.":
    "لم يُقبل هذا الرد. راجع الطلب الحالي وأرسل ردًا مصححًا.",
  "Could not send. Your response is kept here; retry when connected.":
    "تعذّر الإرسال. ردّك محفوظ هنا، أعد المحاولة عند الاتصال.",
  "Your response is saved.": "تم حفظ ردّك.",
  "Open Evidence to check its delivery status.":
    "افتح «الأدلة» للتحقق من حالة التسليم.",
  "Response type": "نوع الرد",
  Photo: "صورة",
  "Written answer": "إجابة مكتوبة",
  "Can’t provide": "لا أستطيع التقديم",
  "Upload palm photo": "رفع صورة النخلة",
  "Retake photo": "إعادة التقاط الصورة",
  "Take photo": "التقاط صورة",
  "Upload photo": "رفع صورة",
  "Selected palm evidence": "دليل النخلة المحدد",
  "Your photo is saved": "تم حفظ صورتك",
  "Bring us closer to your palm": "قرّبنا من نخلتك",
  "Click to choose a different photo": "انقر لاختيار صورة أخرى",
  "Retry to complete this response": "أعد المحاولة لإكمال هذا الرد",
  "Choose a photo or drop it here": "اختر صورة أو أفلتها هنا",
  "JPEG, PNG or WebP · up to 15 MB":
    "صيغ JPEG أو PNG أو WebP · حتى 15 ميغابايت",
  "What’s stopping you?": "ما الذي يمنعك؟",
  "Your answer": "إجابتك",
  "What have you noticed?": "ماذا لاحظت؟",
  "For example, I can’t reach this palm today…":
    "مثال: لا أستطيع الوصول إلى هذه النخلة اليوم…",
  "Answer in your own words. A short reply is fine.":
    "أجب بكلماتك. الرد القصير يكفي.",
  "Leaf colour, trunk damage, recent watering…":
    "لون السعف، تلف الجذع، آخر ري…",
  "Your original response is kept for a safe retry.":
    "ردّك الأصلي محفوظ لإعادة المحاولة بأمان.",
  "Your note will be sent as an observation. No photo needed.":
    "ستُرسل ملاحظتك كمشاهدة ميدانية. لا حاجة إلى صورة.",
  "This request needs a photo. If you can’t take one, choose Can’t provide.":
    "يتطلب هذا الطلب صورة. إذا لم تستطع التقاطها، اختر «لا أستطيع التقديم».",
  "Saved to this case, alongside its measurements.":
    "تُحفظ في هذه الحالة مع قياساتها.",
  "Retry response": "إعادة إرسال الرد",
  "Send observation": "إرسال الملاحظة",
  "Send response": "إرسال الرد",

  // Voice input
  "No speech was detected. Please record again.":
    "لم يُرصد أي كلام. يرجى التسجيل مرة أخرى.",
  "Your recording is longer than the space left. Shorten the text below, then add it.":
    "تسجيلك أطول من المساحة المتبقية. اختصر النص أدناه ثم أضفه.",
  "Added to your text. Check it before sending.":
    "تمت الإضافة إلى نصك. راجعه قبل الإرسال.",
  "Transcription timed out. Your recording is ready to retry.":
    "انتهت مهلة تحويل الصوت إلى نص. تسجيلك جاهز لإعادة المحاولة.",
  "This browser cannot record a supported audio format. Try another browser or type your answer.":
    "لا يستطيع هذا المتصفح التسجيل بصيغة صوت مدعومة. جرّب متصفحًا آخر أو اكتب إجابتك.",
  "Microphone access was blocked. Allow it in your browser’s site settings, then try again.":
    "تم حظر الوصول إلى الميكروفون. اسمح به من إعدادات الموقع في متصفحك ثم حاول مرة أخرى.",
  "No microphone was found. Connect one or type your answer.":
    "لم يُعثر على ميكروفون. وصّل واحدًا أو اكتب إجابتك.",
  "Could not open the microphone. You can still type your answer.":
    "تعذّر فتح الميكروفون. لا يزال بإمكانك كتابة إجابتك.",
  "Voice typing": "الكتابة بالصوت",
  "Record voice": "تسجيل صوتي",
  "Stop & transcribe": "إيقاف وتحويل إلى نص",
  "Allow microphone access…": "اسمح بالوصول إلى الميكروفون…",
  "Turning speech into text…": "جارٍ تحويل الكلام إلى نص…",
  "Cancel recording": "إلغاء التسجيل",
  Cancel: "إلغاء",
  "Retry transcription": "إعادة التحويل إلى نص",
  "Discard recording": "حذف التسجيل",
  "Listening. Say what you’ve noticed.": "جارٍ الاستماع. قل ما لاحظته.",
  "Voice is sent to OpenAI to write your words. Review before sending.":
    "يُرسل الصوت إلى OpenAI لكتابة كلامك. راجعه قبل الإرسال.",
  "Shorten your transcript": "اختصر النص",
  "Add to answer": "إضافة إلى الإجابة",
  "characters ·": "حرفًا ·",
  available: "متاح",
  "Discard transcript": "حذف النص",
  "Al Dhafra farm": "مزرعة الظفرة",
  "Calculate measurements first.": "احسب القياسات أولاً.",
  "Care records could not be loaded.": "تعذّر تحميل سجلات الرعاية.",
  "Case could not be loaded": "تعذّر تحميل الحالة.",
  "Case lookup failed": "تعذّر البحث عن الحالة.",
  "Case not found": "لم نجد الحالة.",
  "Check the degrees, minutes and seconds. Minutes and seconds must be below 60.":
    "تحقّق من الدرجات والدقائق والثواني. يجب أن تكون كل من الدقائق والثواني أقل من 60.",
  "Choose a GeoTIFF": "اختر ملف GeoTIFF.",
  "Choose a JPEG, PNG or WebP photo": "اختر صورة بصيغة JPEG أو PNG أو WebP.",
  "Choose a JPEG, PNG or WebP photo.": "اختر صورة بصيغة JPEG أو PNG أو WebP.",
  "Choose a location away from the poles and the date line.":
    "اختر موقعاً بعيداً عن القطبين وخط التاريخ الدولي.",
  "Choose a north-up RGB GeoTIFF in WGS84, Web Mercator or WGS84 UTM.":
    "اختر صورة GeoTIFF ملوّنة بنظام RGB تتجه إلى الشمال، بإحداثيات WGS84 أو Web Mercator أو WGS84 UTM.",
  "Choose a photo smaller than 15 MB.": "اختر صورة حجمها أقل من 15 ميغابايت.",
  "Choose a supported audio recording": "اختر تسجيلاً صوتياً بصيغة مدعومة.",
  "Choose an area between 0.05 and 4 km².": "اختر مساحة بين 0.05 و4 كم².",
  "Could not capture this photo. Please try again.":
    "تعذّر التقاط الصورة. حاول مرة أخرى.",
  "Could not capture this photo. Try uploading instead.":
    "تعذّر التقاط الصورة. جرّب رفع صورة من جهازك.",
  "Cross-origin writes are not allowed": "لا يُسمح بتعديل البيانات من موقع آخر.",
  "Detector unavailable": "خدمة اكتشاف النخيل غير متاحة.",
  "Enter both latitude and longitude, for example 23°04′41.8″N 54°06′28.2″E.":
    "أدخل خط العرض وخط الطول معاً، مثل ‎23°04′41.8″N 54°06′28.2″E‎.",
  "Enter latitude, longitude. For example: 23.078278, 54.107833.":
    "أدخل خط العرض ثم خط الطول، مثل ‎23.078278, 54.107833‎.",
  "Farm boundary is too large": "حدود المزرعة أكبر من المسموح به.",
  "Farm not found": "لم نجد المزرعة.",
  "Farm records could not be loaded": "تعذّر تحميل سجلات المزرعة.",
  "GeoTIFF exceeds 40 MB": "حجم ملف GeoTIFF يتجاوز 40 ميغابايت.",
  "Give your farm a name before continuing.": "أدخل اسم المزرعة للمتابعة.",
  "Give your farm a name.": "أدخل اسم المزرعة.",
  "Include one latitude (N/S) and one longitude (E/W).":
    "أدخل خط عرض واحداً (N/S) وخط طول واحداً (E/W).",
  "Invalid JSON": "صيغة JSON غير صالحة.",
  "Invalid farm boundary": "حدود المزرعة غير صالحة.",
  "Latitude must be between −80 and 80, and longitude between −180 and 180.":
    "يجب أن يكون خط العرض بين ‎−80 و80، وخط الطول بين ‎−180 و180.",
  "Live camera needs HTTPS or localhost. You can use your phone’s camera picker below, or upload a photo.":
    "يتطلب تشغيل الكاميرا اتصال HTTPS أو localhost. يمكنك استخدام كاميرا الهاتف من الخيار أدناه أو رفع صورة.",
  "Liwa demo farm": "مزرعة ليوا التجريبية",
  "Not found": "لم نجد العنصر المطلوب.",
  "Palm detection is unavailable. Keep your markings and try again.":
    "اكتشاف النخيل غير متاح. احتفظ بالعلامات وحاول مرة أخرى.",
  "Palm marking": "تحديد مواقع النخيل",
  "Photo not found": "لم نجد الصورة.",
  "Photos can be at most 15 MB": "الحد الأقصى لحجم الصورة 15 ميغابايت.",
  "Recording is not available here. Open this site in a browser with microphone access (HTTPS or localhost), or type your answer.":
    "التسجيل غير متاح هنا. افتح الموقع في متصفح يسمح بالوصول إلى الميكروفون عبر HTTPS أو localhost، أو اكتب إجابتك.",
  "Registration is too large": "بيانات التسجيل أكبر من المسموح به.",
  "Request is too large": "حجم الطلب أكبر من المسموح به.",
  "Screening could not finish. Please retry.":
    "تعذّر إتمام الفحص. حاول مرة أخرى.",
  "Screening unavailable.": "الفحص غير متاح.",
  "Send the request as JSON": "أرسل الطلب بصيغة JSON.",
  "That recording was too large. Please record a shorter answer.":
    "حجم التسجيل كبير جداً. سجّل إجابة أقصر.",
  "The analysis connection timed out. Reload the palm to check for saved results before retrying.":
    "انتهت مهلة التحليل. أعد تحميل النخلة للتحقّق من النتائج المحفوظة قبل إعادة المحاولة.",
  "The care service could not be reached. Your request may have been saved; retry safely with the same submission.":
    "تعذّر الاتصال بخدمة الرعاية. قد يكون الطلب محفوظاً، ويمكنك إعادة إرسال البيانات نفسها بأمان.",
  "The case couldn’t be updated. Please try again.":
    "تعذّر تحديث الحالة. حاول مرة أخرى.",
  "The case service is unavailable. Reload the case to see whether your change was saved.":
    "خدمة الحالات غير متاحة. أعد تحميل الحالة للتحقق من حفظ التغيير.",
  "The farm service is temporarily unavailable":
    "خدمة المزرعة غير متاحة مؤقتاً.",
  "The farm service is unavailable. Keep your markings and try saving again.":
    "خدمة المزرعة غير متاحة. احتفظ بالعلامات وحاول الحفظ مرة أخرى.",
  "The investigation couldn’t use this.":
    "تعذّر استخدام هذا الدليل في تقييم الحالة.",
  "The measurements could not be calculated. Please retry.":
    "تعذّر حساب القياسات. حاول مرة أخرى.",
  "The microphone stopped working. Please record again or type your answer.":
    "توقّف الميكروفون عن العمل. سجّل مجدداً أو اكتب إجابتك.",
  "The recording was empty. Please try again.": "التسجيل فارغ. حاول مرة أخرى.",
  "This browser cannot create a record ID. Please update your browser.":
    "لا يستطيع هذا المتصفح إنشاء معرّف للسجل. يرجى تحديث المتصفح.",
  "This case changed while you were viewing it. It has been reloaded; please check it and try again.":
    "تغيّرت الحالة أثناء عرضها وأُعيد تحميلها. راجعها وحاول مرة أخرى.",
  "This farm could not be found.": "لم نجد هذه المزرعة.",
  "This image does not cover the selected farm.":
    "الصورة لا تغطي المزرعة المختارة.",
  "This investigation could not be found for this farm.":
    "لم نجد هذا التقييم ضمن سجلات المزرعة.",
  "This request could not be completed.": "تعذّر إتمام الطلب.",
  "Unknown palm detector": "أداة اكتشاف النخيل غير معروفة.",
  "Upload a GeoTIFF image": "ارفع صورة بصيغة GeoTIFF.",
  "User-provided farm location: 23.078278 north, 54.107833 east":
    "موقع المزرعة الذي حدّدته عند 23.078278 شمالاً و54.107833 شرقاً",
  "Voice recording needs HTTPS. This local HTTP address supports typed answers and photo uploads, but your browser blocks microphone access here.":
    "يتطلب التسجيل الصوتي اتصال HTTPS. يمكنك كتابة الإجابات ورفع الصور هنا، لكن المتصفح يمنع استخدام الميكروفون عبر HTTP.",
  "Voice transcription could not finish. You can retry your recording.":
    "تعذّر تحويل الصوت إلى نص. يمكنك إعادة المحاولة بالتسجيل نفسه.",
  "We couldn’t connect to your farm records.": "تعذّر الاتصال بسجلات المزرعة.",
  "We couldn’t load the conversation. Please try again.":
    "تعذّر تحميل المحادثة. حاول مرة أخرى.",
  "We couldn’t load the investigation. Check your connection and try again.":
    "تعذّر تحميل التقييم. تحقّق من الاتصال وحاول مرة أخرى.",
  "We couldn’t load your saved photos and answers. Some may be missing below. Please try again.":
    "تعذّر تحميل الصور والإجابات المحفوظة. قد لا يظهر بعضها أدناه. حاول مرة أخرى.",
  "Your farm couldn’t be saved. Your markings are still here; please try again.":
    "تعذّر حفظ المزرعة. ما زالت علاماتك موجودة، حاول مرة أخرى.",
  "Farm location": "موقع المزرعة",
  record: "سجل",
  "Al Dhafra · Demo": "الظفرة · تجربة",
  "Use up to 300 marked palms in the demo.":
    "يمكنك تحديد ما يصل إلى 300 نخلة في التجربة.",
  "Reset the demo before adding another farm.":
    "أعد ضبط التجربة قبل إضافة مزرعة أخرى.",
  "Reload your farm before editing.": "أعد تحميل المزرعة قبل التعديل.",
  "Farm changed. Reload and try again.":
    "تغيّرت بيانات المزرعة. أعد تحميلها وحاول مرة أخرى.",
  "Farm not found.": "لم نجد المزرعة.",
  "Case not found.": "لم نجد الحالة.",
  "This case has already been resolved.": "أُغلقت هذه الحالة بالفعل.",
  "Case changed.": "تغيّرت الحالة. أعد تحميلها.",
  "Enter a message up to 2000 characters.": "اكتب رسالة لا تتجاوز 2000 حرف.",
  "Message ID already used.": "استُخدم معرّف الرسالة من قبل.",
  "Enter a field note or choose a photo.": "اكتب ملاحظة ميدانية أو اختر صورة.",
  "Choose a readable JPEG photo.": "اختر صورة سليمة بصيغة JPEG.",
  "Submission ID already used.": "استُخدم معرّف الإرسال من قبل.",
  "This request is closed.": "أُغلق هذا الطلب.",
  "Please send a smaller file.": "أرسل ملفاً أصغر.",
  "The demo is temporarily unavailable. Try again.":
    "التجربة غير متاحة مؤقتاً. حاول مرة أخرى.",
  "Invalid demo request.": "طلب التجربة غير صالح.",
  "Demo workspace full. Reset the demo or use a smaller farm.":
    "امتلأت مساحة التجربة. أعد ضبطها أو اختر مزرعة أصغر.",
  "Record up to one minute.": "سجّل لمدة لا تتجاوز دقيقة واحدة.",
  "Expected PCM audio.": "استخدم تسجيلاً صوتياً بصيغة PCM.",
  "Failed to fetch": "تعذّر الاتصال بالخادم. تحقّق من اتصالك وحاول مرة أخرى.",
  "{radius} m crown radius": "نصف قطر التاج {radius} م",
  "{radius} m crown": "تاج بنصف قطر {radius} م",
  "{age} years": "العمر بالسنوات {age}",
  "{index} pixel range {min} to {max}, median {median}, on a scale from minus one to one":
    "تتراوح قيم بكسلات {index} بين {min} و{max}، والوسيط {median}، على مقياس من سالب واحد إلى واحد.",
};
