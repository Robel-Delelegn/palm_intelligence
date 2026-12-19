/** Arabic for fixed sentences the backend stores in English: screening results,
 * data-quality reasons, notifications, case history and the offline investigator.
 *
 * Records stay English in the database and API; they are translated only for display.
 * A key matches the whole sentence. `{name}` matches a value, which is itself translated
 * when it is a known word (for example a priority). Free text written by the AI or by
 * farmers never matches these sentences and is shown as written. */
export const arabicRecords: Record<string, string> = {
  // Shared values used inside sentences
  "high priority": "أولوية عالية",
  high_priority: "أولوية عالية",
  warning: "تحذير",
  no_anomaly: "بلا تنبيه",
  insufficient_data: "تحتاج بيانات",
  photo: "صورة",
  observation: "ملاحظة",
  "unable to provide": "تعذّر التقديم",
  unable_to_provide: "تعذّر التقديم",
  "palm details": "تفاصيل النخلة",
  measurements: "القياسات",
  "palm details, measurements": "تفاصيل النخلة والقياسات",
  top: "العلوي",
  bottom: "السفلي",
  left: "الأيسر",
  right: "الأيمن",
  full: "الكامل",

  // Farmer-added request (photo or note at any time)
  "Send a clear photo of this palm, or a short note on what you see. Add a note to say which part of the palm the photo shows.":
    "أرسل صورة واضحة لهذه النخلة، أو ملاحظة قصيرة عمّا تراه. واكتب ملاحظة توضّح أي جزء من النخلة تظهره الصورة.",
  "You chose to add a photo or note. The investigator reviews it with the case.":
    "اخترت إضافة صورة أو ملاحظة. سيراجعها المحقق مع الحالة.",
  "Farmer chose to add a photo or note.": "اختار المزارع إضافة صورة أو ملاحظة.",

  // Screening (Module 4)
  "{index} {value} {comparison} {threshold} — {priority} rule triggered.":
    "انطبقت قاعدة {priority} على قراءة المؤشر ‎{index} {value} {comparison} {threshold}‎.",
  "No configured screening rule was triggered.": "لم تنطبق أي قاعدة فحص.",
  "More data is needed before screening.": "يلزم مزيد من البيانات قبل الفحص.",
  "Prioritize this palm for a field inspection and record what you find.":
    "أعطِ هذه النخلة أولوية في الفحص الميداني وسجّل ما تجده.",
  "Check this palm during your next field round and record any visible changes.":
    "افحص هذه النخلة في جولتك الميدانية القادمة وسجّل أي تغيّرات ظاهرة.",
  "Continue routine observation. Passing these rules does not confirm palm health.":
    "استمر في المراقبة المعتادة. اجتياز هذه القواعد لا يؤكد سلامة النخلة.",
  "Review the data checks below, then update measurements or choose a matching rule set.":
    "راجع فحوصات البيانات أدناه، ثم حدّث القياسات أو اختر مجموعة قواعد مناسبة.",
  "No measurements are saved for this palm.":
    "لا توجد قياسات محفوظة لهذه النخلة.",
  "The crown has changed since these measurements were calculated.":
    "تغيّر التاج منذ حساب هذه القياسات.",
  "This rule set does not apply to the measurement source.":
    "مجموعة القواعد هذه لا تنطبق على مصدر القياس.",
  "The observation did not pass its quality checks.":
    "لم تجتز المشاهدة فحوصات الجودة.",
  "At least {count} usable pixels are required.":
    "يلزم {count} بكسل صالح على الأقل.",
  "At least {percent} usable crown coverage is required.":
    "يلزم تغطية صالحة للتاج لا تقل عن {percent}.",
  "Synthetic observations cannot receive a validated screening result.":
    "لا يمكن أن تحصل المشاهدات المصطنعة على نتيجة فحص معتمدة.",
  "A verified imagery capture date is required.":
    "يلزم تاريخ موثّق لالتقاط الصورة.",
  "Imagery must be within the last {days} days.":
    "يجب أن تكون الصور خلال آخر {days} يومًا.",
  "{index} has no usable measurement.": "لا يوجد قياس صالح لمؤشر {index}.",
  "{index} has too few usable pixels.":
    "عدد البكسلات الصالحة لمؤشر {index} قليل جدًا.",

  // Image quality (Module 2)
  "Crown radius is not recorded": "نصف قطر التاج غير مسجل",
  "Crown extraction exceeds the local processing limit":
    "استخراج التاج يتجاوز حد المعالجة المحلي",
  "Native multispectral resolution is too coarse for this crown":
    "دقة الصور متعددة الأطياف أقل من أن تغطي هذا التاج",
  "No pixel centers fall inside this crown":
    "لا تقع مراكز أي بكسلات داخل هذا التاج",
  "Fewer than 3 usable crown pixels": "أقل من 3 بكسلات صالحة في التاج",
  "Less than 50% of crown pixels are usable":
    "أقل من 50٪ من بكسلات التاج صالحة",

  // Notifications (Module 6)
  // The backend writes "palm P005", or "a palm" when the label is unknown.
  "Evidence needed for palm {label}": "مطلوب دليل للنخلة {label}",
  "Next step for palm {label}": "الخطوة التالية للنخلة {label}",
  "New reply about palm {label}": "رد جديد بشأن النخلة {label}",
  "Evidence needed for a palm": "مطلوب دليل لإحدى النخيل",
  "Next step for a palm": "الخطوة التالية لإحدى النخيل",
  "New reply about a palm": "رد جديد بشأن إحدى النخيل",

  estimated: "تقديري",
  measured: "قياس ميداني",
  "Insufficient usable crown pixels; value withheld":
    "لا توجد بكسلات صالحة كافية في قمة النخلة لحساب القيمة.",
  "No valid pixels with a non-zero denominator":
    "لا يمكن حساب المؤشر لأن المقام يساوي صفراً في كل البكسلات الصالحة.",
  "Required band missing: NIR and red needed":
    "يتطلب هذا الحساب نطاقي الأشعة تحت الحمراء القريبة والضوء الأحمر.",
  "Required band missing: NIR and red edge needed":
    "يتطلب هذا الحساب نطاقي الأشعة تحت الحمراء القريبة والحافة الحمراء.",
  "Required band missing: NIR and green needed":
    "يتطلب هذا الحساب نطاقي الأشعة تحت الحمراء القريبة والضوء الأخضر.",
  // Screening sources and field history
  "RGB screening": "الفحص بالصور الملوّنة (RGB)",
  "Experimental rules for testing the inspection workflow with RGB-derived indices. These cutoffs are demonstration settings, not validated agricultural thresholds. Flags indicate rule matches, not a disease diagnosis. Imagery capture date is unknown.":
    "نعتمد هنا على ألوان الصورة لتحديد النخيل الذي يستحق الفحص أولاً. حدود التنبيه تجريبية ولم تُعتمد زراعياً. ظهور التنبيه لا يعني أن النخلة مريضة. تاريخ التقاط الصورة غير معروف.",
  "RGB basemap mosaic; sensor not supplied":
    "صور ملوّنة مجمّعة لخريطة الأساس. نوع المستشعر غير معروف.",
  "Native sensor resolution is unknown; displayed pixels are not independent spectral measurements":
    "دقة المستشعر الأصلية غير معروفة. كل بكسل معروض لا يمثّل بالضرورة قياساً طيفياً مستقلاً.",
  "RGB channel substitutions are a visual prototype, not infrared measurements or health evidence":
    "نستخدم ألوان الصورة للتجربة فقط. لا تقيس هذه الطريقة الأشعة تحت الحمراء ولا تثبت سلامة النخلة.",
  "No cloud/shadow mask supplied; mixed soil and shadow pixels may remain":
    "لم تُستبعد السحب والظلال. قد تشمل القياسات أجزاء من التربة والظل.",
  "The image only partially covers the crown":
    "لا تظهر قمة النخلة كاملة في الصورة.",
  "Crown alignment and soil/shadow contamination require visual verification":
    "تحقّق بصرياً من حدود قمة النخلة ومن عدم دخول التربة أو الظل في القياس.",
  "rgb proxy": "تقدير من ألوان الصورة (RGB)",
  multispectral: "صور متعددة الأطياف",
  synthetic: "بيانات محاكاة",
  "no anomaly": "لم يظهر تنبيه",
  "insufficient data": "البيانات غير كافية",
  "case opened": "فتح الحالة",
  "flag attached": "إضافة تنبيه",
  "state changed": "تغيّر وضع الحالة",
  "request created": "طلب معلومات من المزارع",
  "evidence received": "استلام دليل",
  "evidence requested": "طلب دليل",
  "finding recorded": "تسجيل نتيجة",
  "investigator failed": "تعذّر إكمال التقييم",
  "evaluation resumed": "استئناف التقييم",
  resolved: "إغلاق الحالة",
  "case resolved": "إغلاق الحالة",
  "message received": "استلام رسالة",
  "agent replied": "ردّ المساعد",

  // Case history (Module 5)
  "Opened from a {status} screening flag.":
    "فُتحت الحالة من تنبيه فحص ({status}).",
  "A new {status} screening flag was attached (profile {profile} v{version}).":
    "أُضيف تنبيه فحص جديد ({status}) (الملف {profile} الإصدار {version}).",
  "An older {status} screening flag was attached for the record; the newer flag stays current.":
    "أُضيف تنبيه فحص أقدم ({status}) للسجل، ويبقى التنبيه الأحدث هو المعتمد.",
  "Farmer submitted {kind}.": "أرسل المزارع {kind}.",
  "Farmer submitted photo.": "أرسل المزارع صورة.",
  "Farmer submitted observation.": "أرسل المزارع ملاحظة.",
  "Farmer submitted unable to provide.": "أبلغ المزارع بتعذّر تقديم الدليل.",
  "Farmer added a message.": "أضاف المزارع رسالة.",
  "Evaluating the case.": "جارٍ تقييم الحالة.",
  "Case resolved.": "تم إغلاق الحالة.",
  "Investigator failed after {attempts} attempts ({error}). Evidence is kept; resume the case to try again.":
    "تعذّر على المحقق الإكمال بعد {attempts} محاولات ({error}). الأدلة محفوظة، استأنف الحالة للمحاولة مجددًا.",

  // What I checked (AI tool steps)
  "Reviewed saved questions, answers and earlier findings.":
    "راجعتُ الأسئلة والإجابات والنتائج السابقة المحفوظة.",
  "Retrieved {count} saved measurement record(s) for this palm.":
    "استرجعتُ {count} من سجلات القياس المحفوظة لهذه النخلة.",
  "Opened the {region} view of photo {photo}.":
    "فتحتُ الجزء {region} من الصورة {photo}.",

  // Offline investigator (PALM_INVESTIGATOR=fake)
  "Take one clear daylight photo of the whole crown of this palm from a few metres away, and add a short note: are fronds yellowing, drying or drooping, is there frass, oozing or holes on the trunk, and when was the palm last irrigated?":
    "ابتعد بضعة أمتار والتقط في ضوء النهار صورة واضحة تُظهر قمة النخلة وسعفها بالكامل. اكتب ما تراه. هل اصفرّ السعف أو جفّ أو تدلّى؟ هل ترى على الجذع ثقوباً أو سائلاً أو فتاتاً يشبه نشارة الخشب؟ متى رُويت النخلة آخر مرة؟",
  "Screening flagged this palm from imagery. A current photo and field notes are needed before any cause can be suggested.":
    "أظهر فحص الصورة أن هذه النخلة تحتاج إلى معاينة. نحتاج إلى صورة حديثة وملاحظاتك من المزرعة قبل أن نقترح سبباً محتملاً.",
  "Thank you for the note. Please also add a clear daylight photo of the whole crown, so the fronds can be compared with the screening result.":
    "شكرًا على ملاحظتك. يرجى أيضًا إضافة صورة واضحة في ضوء النهار للتاج كاملًا، لمقارنة السعف بنتيجة الفحص.",
  "A written observation alone cannot be compared with the imagery flag.":
    "لا يمكن مقارنة الملاحظة المكتوبة وحدها بتنبيه الصور.",
  "Requesting a crown photo and field observation.":
    "طلب صورة للتاج وملاحظة ميدانية.",
  "Observation received; a crown photo is still needed.":
    "تم استلام الملاحظة، ولا تزال صورة التاج مطلوبة.",
  "Crown photo received; recording a provisional next action.":
    "تم استلام صورة التاج، وتسجيل خطوة تالية مبدئية.",
  "The farmer cannot provide the requested evidence.":
    "لا يستطيع المزارع تقديم الدليل المطلوب.",
  "{count} crown photo(s) received.": "تم استلام {count} صورة للتاج.",
  "Possible water or heat stress (unconfirmed).":
    "احتمال إجهاد مائي أو حراري (غير مؤكد).",
  "Possible pest damage such as red palm weevil (unconfirmed).":
    "احتمال ضرر من آفة مثل سوسة النخيل الحمراء (غير مؤكد).",
  "Screening uses an experimental profile; its thresholds are not agronomic.":
    "يعتمد الفحص على ملف تجريبي، وحدوده ليست معايير زراعية معتمدة.",
  "Screening thresholds come from a validated profile but remain indicative.":
    "حدود الفحص مأخوذة من ملف معتمد لكنها تبقى استرشادية.",
  "Missing context: {items}.": "معلومات ناقصة: {items}.",
  "The palm was moved or resized after this measurement.":
    "تم نقل النخلة أو تغيير حجمها بعد هذا القياس.",
  "The placeholder investigator does not analyse photo content.":
    "المحقق التجريبي لا يحلل محتوى الصور.",
  "Walk to the palm, check the trunk base and crown for weevil signs, check irrigation, then re-screen after the next imagery update.":
    "توجّه إلى النخلة، وافحص قاعدة الجذع والتاج بحثًا عن علامات السوسة، وتحقق من الري، ثم أعد الفحص بعد تحديث الصور القادم.",
  "When you can see this palm, describe which leaves have changed and when you first noticed it. A written observation can help without a photo.":
    "عندما ترى هذه النخلة، صف السعف الذي تغيّر ومتى لاحظت ذلك أول مرة. الملاحظة المكتوبة قد تفيد حتى بدون صورة.",
  "Arrange an on-site inspection by an agronomist or extension officer.":
    "رتّب فحصًا ميدانيًا من قِبل مهندس زراعي أو مرشد زراعي.",
  "Arrange an on-site inspection before deciding on treatment.":
    "رتّب فحصًا ميدانيًا قبل اتخاذ قرار العلاج.",
  "No conclusion after {count} evidence requests.":
    "لا توجد نتيجة بعد {count} طلبات للأدلة.",
};
