-- khamsat_demo_seed.sql
-- Removable Khamsat-inspired demo data across all 10 Arabic categories.
-- Run AFTER at least one user exists in auth.users (assigns demo services to the first admin/user).
-- To remove later, run: supabase/seeds/khamsat_demo_cleanup.sql

begin;

do $$
declare
  v_owner uuid;
  c_design integer;
  c_video integer;
  c_dev integer;
  c_mkt integer;
  c_write integer;
  c_ai integer;
  c_biz integer;
  c_eng integer;
  c_edu integer;
  c_life integer;
begin
  select id into v_owner from profiles where role = 'admin' order by created_at asc limit 1;
  if v_owner is null then
    select id into v_owner from profiles order by created_at asc limit 1;
  end if;
  if v_owner is null then
    raise exception 'No user found in profiles. Sign in once with Google first.';
  end if;

  select id into c_design from categories where slug = 'design';
  select id into c_video from categories where slug = 'video-audio';
  select id into c_dev from categories where slug = 'programming';
  select id into c_mkt from categories where slug = 'marketing';
  select id into c_write from categories where slug = 'writing-translation';
  select id into c_ai from categories where slug = 'ai-ml';
  select id into c_biz from categories where slug = 'business';
  select id into c_eng from categories where slug = 'engineering';
  select id into c_edu from categories where slug = 'education';
  select id into c_life from categories where slug = 'lifestyle';

  insert into services (
    seller_id, category_id, title, description, buyer_instructions,
    price_iqd, delivery_days, governorate, status, is_featured, extras, orders_count, rating_avg, rating_count
  ) values
    (
      v_owner, c_design,
      '[DEMO] تصميم شعار احترافي وهوية بصرية متكاملة للمتاجر العراقية',
      'أقدم تصميم شعار مبتكر يعكس هوية مشروعك مع دليل استخدام الألوان والخطوط العربية وملفات PNG شفافة عالية الدقة جاهزة للطباعة والسوشيال ميديا.',
      'أرسل اسم المشروع، المجال، الألوان المفضلة، وأي شعارات مرجعية تعجبك.',
      25000, 3, 'بغداد', 'active', true,
      '[{"id":"demo-e1","title":"تسليم الملفات المفتوحة (AI / PSD)","price_iqd":15000,"extra_days":0},{"id":"demo-e2","title":"غلاف سوشيال ميديا وبطاقة عمل","price_iqd":20000,"extra_days":1}]'::jsonb,
      24, 4.90, 18
    ),
    (
      v_owner, c_design,
      '[DEMO] تصميم 5 منشورات سوشيال ميديا احترافية لإنستغرام وفيسبوك',
      'تصاميم إعلانية متناسقة بهوية علامتك التجارية لجذب الانتباه وزيادة التفاعل والمبيعات مع إمكانية التعديل مرتين مجاناً.',
      'شارك النصوص المطلوبة والشعار والصور الخاصة بالمنتجات.',
      20000, 2, 'البصرة', 'active', true,
      '[{"id":"demo-e3","title":"5 منشورات إضافية","price_iqd":15000,"extra_days":1}]'::jsonb,
      19, 4.80, 13
    ),
    (
      v_owner, c_video,
      '[DEMO] مونتاج فيديو ريلز وتيك توك احترافي مع ترجمة عربية متحركة',
      'تحويل مقاطعك الخام إلى ريلز سريع الإيقاع وجذاب مع مؤثرات صوتية وتلوين سينمائي وكابشن عربي واضح ومميز.',
      'أرسل رابط الفيديو الخام والنمط الذي تفضله.',
      15000, 2, 'النجف', 'active', true,
      '[{"id":"demo-e4","title":"تسليم مستعجل خلال 24 ساعة","price_iqd":10000,"extra_days":-1}]'::jsonb,
      31, 4.95, 22
    ),
    (
      v_owner, c_dev,
      '[DEMO] تطوير صفحة هبوط سريعة بـ Next.js متوافقة مع الهواتف وRTL',
      'بناء صفحة هبوط احترافية بدعم كامل للغة العربية وسرعة تحميل عالية مهيأة للحملات الإعلانية وربط نموذج التواصل أو واتساب.',
      'أرسل محتوى الصفحة والأقسام المطلوبة والشعار.',
      65000, 4, 'أربيل', 'active', true,
      '[{"id":"demo-e5","title":"ربط الدومين والنشر على Cloudflare","price_iqd":20000,"extra_days":1}]'::jsonb,
      14, 5.00, 11
    ),
    (
      v_owner, c_mkt,
      '[DEMO] إعداد خطة حملة إعلانية ممولة على إنستغرام وفيسبوك داخل العراق',
      'تحديد الجمهور المستهدف حسب المحافظات العراقية، صياغة نصوص إعلانية مقنعة، وتوزيع الميزانية لتحقيق أفضل عائد على الإعلان.',
      'أرسل رابط الصفحة، نوع المنتج، والميزانية التقريبية.',
      30000, 2, 'بغداد', 'active', true,
      '[{"id":"demo-e6","title":"متابعة وتحسين الحملة لمدة أسبوع","price_iqd":35000,"extra_days":5}]'::jsonb,
      27, 4.85, 19
    ),
    (
      v_owner, c_write,
      '[DEMO] كتابة 10 أوصاف منتجات تسويقية احترافية ومتوافقة مع SEO',
      'نصوص عربية جذابة تحفّز العميل على الشراء وتبرز مزايا المنتج بلغة سلسة تناسب السوق العراقي والخليجي.',
      'أرسل أسماء المنتجات ومواصفاتها الأساسية.',
      15000, 2, 'نينوى', 'active', false,
      '[]'::jsonb,
      16, 4.75, 10
    ),
    (
      v_owner, c_ai,
      '[DEMO] بناء بوت رد آلي ذكي لتيليجرام أو واتساب باستخدام الذكاء الاصطناعي',
      'أتمتة الرد على أسئلة الزبائن حول الأسعار والتوصيل داخل العراق على مدار الساعة مع ربط قائمة الأسئلة الشائعة.',
      'أرسل قائمة الأسئلة والأجوبة المتكررة وتفاصيل المتجر.',
      55000, 4, 'بغداد', 'active', true,
      '[{"id":"demo-e7","title":"ربط تسجيل الطلبات مع Google Sheets","price_iqd":25000,"extra_days":1}]'::jsonb,
      9, 4.90, 7
    ),
    (
      v_owner, c_biz,
      '[DEMO] إعداد دراسة جدوى مالية مبسطة لمشروع صغير أو متجر إلكتروني',
      'تقدير التكاليف التأسيسية والتشغيلية ونقطة التعادل وخطة التسعير والأرباح المتوقعة لأول 12 شهراً في ملف Excel منظم.',
      'أرسل فكرة المشروع ورأس المال المبدئي والمحافظة.',
      45000, 3, 'السليمانية', 'active', false,
      '[]'::jsonb,
      8, 4.80, 6
    ),
    (
      v_owner, c_eng,
      '[DEMO] تصميم مخطط معماري 2D لتقسيم منزل سكني (100 - 250 م²)',
      'توزيع عملي للغرف والإنارة والتهوية الطبيعية وفق الذوق العراقي الحديث مع تسليم ملفات PDF وDWG جاهزة للتنفيذ.',
      'أرسل أبعاد قطعة الأرض والاتجاهات وعدد الغرف.',
      75000, 5, 'كربلاء', 'active', false,
      '[]'::jsonb,
      11, 4.70, 8
    ),
    (
      v_owner, c_edu,
      '[DEMO] جلسة تدريب فردية عبر Zoom في البرمجة أو التصميم أو التسويق',
      'شرح عملي مباشر لمدة 60 دقيقة مع تطبيقات واقعية وإجابة عن جميع أسئلتك ومراجعة مشروعك خطوة بخطوة.',
      'حدد الموضوع والوقت المناسب لك.',
      15000, 1, 'بابل', 'active', false,
      '[]'::jsonb,
      20, 4.90, 15
    ),
    (
      v_owner, c_life,
      '[DEMO] مراجعة وتطوير السيرة الذاتية CV باللغة العربية والإنجليزية ATS',
      'إعادة صياغة السيرة الذاتية بشكل احترافي متوافق مع أنظمة التوظيف الحديثة لإبراز خبراتك وزيادة فرص القبول.',
      'أرسل سيرتك الحالية أو قائمة خبراتك ودراستك.',
      15000, 2, 'ذي قار', 'active', false,
      '[]'::jsonb,
      13, 4.85, 9
    ),
    (
      v_owner, c_mkt,
      '[DEMO] خدمة بانتظار المراجعة لاختبار طابور الإدارة',
      'خدمة تجريبية بحالة قيد المراجعة حتى تجرب اعتمادها أو رفضها مباشرة من لوحة الإدارة (/admin).',
      'تفاصيل تجريبية فقط.',
      20000, 2, 'بغداد', 'pending_review', false,
      '[]'::jsonb,
      0, 0.00, 0
    );

  -- Demo buyer requests (only if table exists from 0004_service_requests.sql)
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'service_requests') then
    insert into service_requests (
      buyer_id, category_id, title, description, budget_iqd, delivery_days, governorate, status
    ) values
      (
        v_owner, c_design,
        '[DEMO] مطلوب تصميم هوية بصرية لبراند قهوة مختصة في بغداد',
        'نحتاج شعار عصري وتصميم أكواب وباكج مع ألوان دافئة مناسبة لمقهى في الكرادة، التسليم بملفات مفتوحة.',
        80000, 5, 'بغداد', 'open'
      ),
      (
        v_owner, c_dev,
        '[DEMO] مطلوب متجر إلكتروني بسيط مع الدفع عند الاستلام',
        'متجر لبيع الإكسسوارات يدعم اللغة العربية وتوصيل لجميع المحافظات العراقية مع لوحة تحكم سهلة للطلبات.',
        150000, 7, 'البصرة', 'open'
      );
  end if;

  raise notice 'KHAMSAT DEMO SEED INSERTED SUCCESSFULLY';
end;
$$;

commit;
