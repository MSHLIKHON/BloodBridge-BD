# বাকি কাজ ও শেষ করার ক্রম

অবস্থা যাচাই: ২৮ ডিসেম্বর ২০২৬। এটি release checklist; ভবিষ্যতের কাজ সম্পন্ন হয়েছে এমন দাবি নয়। নতুন feature যোগ না করে বর্তমান scope শেষ করার পরিকল্পনা।

## এই design pass-এ যাচাই হয়েছে

- Home-এর shared gradient/depth এবং University registration-এ Student ID ও private ID-card upload।
- Personal Donor/Seeker dashboard, তিনটি আলাদা request view, পরবর্তী করণীয় ও তিন অংশের request form।
- Hospital overview-এর patient request / donor appointments / reservations, stock summary ও attention filter। Transaction অনুযায়ী stock operation, retry এবং navigation-এর পরে পুরোনো response থেকে সুরক্ষা।
- সংশ্লিষ্ট automated checks এবং আলাদা fictional QA database-এ browser preview। এটি মূল database বা physical phone acceptance নয়।

## ভেতরের বাকি review

1. University-এর student status, নিজস্ব ID-card link, reviewer queue/filter/pagination এবং অনুমোদনের পরে club shortcut এই pass-এ যাচাই হয়েছে। Club/campaign-এর মূল page-এর final design review বাকি।
2. Main Admin-এর সারাংশ, অ্যাকাউন্ট খোঁজা, হাসপাতালের আবেদন ও প্রতিষ্ঠানভিত্তিক তালিকা যাচাই হয়েছে। রিপোর্টের বাংলা ফিল্টার, মোবাইলের ফলাফল ও চ্যাটে প্রাপক বাছাই যাচাই হয়েছে।
3. স্বাস্থ্যতথ্য, রক্তদানের ইতিহাস ও নোটিফিকেশনের বাংলা ইন্টারফেস, রিপোর্ট ফর্ম, অপঠিত বার্তার ফিল্টার ও পড়ার অবস্থা যাচাই হয়েছে। ডেমোতে ইতিহাসের খালি অবস্থা দেখা হয়েছে। রিজার্ভেশন, স্ক্রিনিং ও অনুরোধের বিস্তারিত পাতা বাকি।
4. সব role-এর পরিবর্তিত screen নিয়ে একসঙ্গে registration → verification → approval → request/donation → history/report চালিয়ে final regression।

## বাইরের ও mobile review

- সব 38 page/view entry-তে ছোট screen, keyboard, long names, form error, footer, contrast ও reduced-motion পরীক্ষা। Home/University registration ও dashboard-এর আগের checks সব page-এর review-এর বিকল্প নয়।
- আসল Android ও iPhone-এ PWA install, touch navigation, keyboard, reconnect/offline, private document download এবং role journey পরীক্ষা।
- ব্যবহারকারীর final visual acceptance নিয়ে অবশিষ্ট সমস্যাগুলো সংশোধন।

## Public release-এর আগে আবশ্যক

- Email ও SMS provider দিয়ে demo OTP-এর পরিবর্তে বাস্তব delivery বাস্তবায়ন/configure করা; expiry, resend, delivery failure পরীক্ষা। Provider এখনো নেই।
- Hosting/domain, HTTPS/secure cookies, dedicated database user ও private file/access rules। Production-এ standard demo credentials বন্ধ বা বদলানো।
- Target server-এ scheduled/off-machine backup ও restore exercise, deployment smoke test এবং release audit।
- Native store app প্রকাশ চাইলে packaging/signing/store review আলাদা scope; বর্তমান লক্ষ্য responsive web/PWA।

## প্রাথমিক সময়ের হিসাব

Scope অপরিবর্তিত রেখে design ও integration review-এর জন্য প্রায় **৫–৮ কর্মদিবসের কাজ**, provider ও hosting প্রস্তুত থাকলে release acceptance-এর জন্য আরও **২–৪ কর্মদিবসের কাজ** ধরে পরিকল্পনা করা যায়। এটি effort estimate, নির্দিষ্ট delivery date নয়। Provider approval, বাস্তব device পাওয়া, নতুন feedback বা পাওয়া bug অনুযায়ী হিসাব বদলাবে। Hosting/provider অপেক্ষা করলেও প্রথম দুটি review ধাপ এগোনো যায়।

বাংলা ও English সুইচ, Noto Sans Bengali এবং ফর্মের তথ্য রেখে ভাষা বদলানো যোগ হয়েছে। হোম, নিবন্ধন, লগইন, ডোনার ড্যাশবোর্ড ও নোটিফিকেশন ব্রাউজারে যাচাই হয়েছে। পুরোনো PHP পাতার সব লেখা, সার্ভারের বার্তা ও প্রতিটি ভূমিকার পুরো প্রবাহে অনুবাদ যাচাই বাকি।

পরের ধাপ **রিজার্ভেশন ও হাসপাতালের স্ক্রিনিং**।

সবার জন্য একটি Home, সহজ ভাষা ও কম ধাপ রাখার স্থায়ী নির্দেশনা: [Design requirements](DESIGN_REQUIREMENTS_BN.md)। এই pass-এ মূল Home ও University অংশের বাংলা উন্নত হয়েছে; পুরো project-এর সব ইংরেজি label এখনো অনুবাদ করা হয়নি।
