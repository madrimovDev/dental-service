# Claude Code — Project Context

Bu fayl Claude Code uchun loyiha konteksti. Har yangi sessiyada birinchi o'qiladi.

> ⚠️ **REDESIGN FAOL (2026-06-09).** Loyiha "Dental SaaS" → **kengaytiriladigan klinika platformasi + rolga moslashuvchi UX** ga qayta yo'naltirildi. M1–M5 yadro qurilgan va saqlanadi (gibrid: ko'chiriladi, qayta qurilmaydi).
>
> 🧪 **ENG SO'NGGI (2026-11-20) — klinika sinovi fikrlari + 2 raundli logikaviy audit + tuzatishlar.** 21 fikr: [`docs/CLINIC-FEEDBACK-2026-11-19.md`](./docs/CLINIC-FEEDBACK-2026-11-19.md). Audit (`.claude/workflows/logic-audit.js`, auditor/refuter agentlari): [`docs/LOGIC-AUDIT-2026-11-19.md`](./docs/LOGIC-AUDIT-2026-11-19.md) → master backlog [`docs/FIX-BACKLOG-2026-11-19.md`](./docs/FIX-BACKLOG-2026-11-19.md) (FX-01…174, 🛠 avtonom qarorlar D-1…D-17). **Batch 1** (29 FX, 6 lane) `9b1c7bc2`, **batch 2** (145 FX, 17 lane, `.claude/workflows/fix-lanes.js`) `52d466d1` — `main`da, push qilingan; gate: typecheck/build/RLS yashil, API qolgan yiqilishlar faqat `mock.module` sinfi (KNOWN-TEST-FAILURES). Migratsiyalar 0061–0068. Seam review har batch'da haqiqiy kesishma nuqsonlarini topdi (reconcile `reminder_lead_hours`, savepoint afterCommit, lab reassign failed op) — majburiy. **FW-1 ✅ `c54e142a`** (FT-01 reja epiki, FT-04 chegirma, FT-05 kalendar, FT-06 kamera + kassa rasmi, FT-07 bot o'z-o'ziga xizmat; migratsiyalar 0069–0072, RLS 0023; qarorlar D-18…D-26; seam: `newStagePricer` barcha bosqich yo'llarida, `/uploads` avatar carve-out + kassa rasmi filial doirasi). 🪟 Windows: kamera (runbook §4d). **Keyingi (foydalanuvchi FW-1 dan keyin to'xtatdi):** FW-2 (FT-02/03 rozilik+shartnoma, FT-08 PWA, FT-09 rentgen, FT-10 AI, FT-11 banner) — spec `docs/superpowers/specs/2026-11-19-clinic-features-design.md`, reja `docs/superpowers/plans/2026-11-20-features.md`.
>
> 🗺️ **YAKUNLASH YO'L XARITASI (2026-11-11) — ishni shu yerdan boshlang: [`docs/superpowers/specs/2026-11-11-completion-roadmap-design.md`](./docs/superpowers/specs/2026-11-11-completion-roadmap-design.md).** «Tugadi» = P1–P18 + UI-0…UI-4 + lab portali (alohida brainstorm) + VPS/domen/TLS (eng oxiri). Tartib: P (1–5) → UI → lab → infra. Real klinika YO'Q, VM o'chirilgan — hammasi lokalda. Asosiy qarorlar: P18 = `expiresAt` + 7 kun imtiyoz, keyin to'liq blok (to'lov ekrani); P6 = faqat owner tiklaydi, vaqtinchalik parol + majburiy almashtirish; karta sub-turi (Terminal/Click/Payme/Boshqa), integratsiyasiz; kreslo modeli yo'q; desktop zaxira papkaga + UI orqali tiklash (owner). Uzaytirish faqat heartbeat orqali (internet shart, offline kod yo'q). **Ijro qoidalari:** [`docs/ORCHESTRATION-GUIDE.md`](./docs/ORCHESTRATION-GUIDE.md) — Haiku/Sonnet/Opus + dinamik effort, subagentlarda advisor YO'Q (`.claude/agents/*` allowlist), faqat nomlangan testlar, to'liq to'plam faqat merge oldidan bir marta, lane'ga alohida test bazasi, merge/push — controller.
>
> 🔬 **ENG SO'NGGI (2026-11-11) — 9 domenli feature tadqiqoti: [`docs/FEATURE-RESEARCH-2026-11-11.md`](./docs/FEATURE-RESEARCH-2026-11-11.md).** ~90 feature, 18 ustuvor topilma (P1–P18), offline/online rejim jadvali va keyingi tekshiruv rejasi. Kod hali TEGILMAGAN.
> 🦷 **DENTDO LANDING (2026-11-12) ✅ — JONLI:** brend **Dentdo**, sotuv sahifasi `https://dental.madrimov.uz` (`apps/landing`, uz/ru statik, `deploy.sh landing`), ilova endi `https://app.dental.madrimov.uz`. Taklif: 30 kun bepul (`SAAS_TRIAL_DAYS=30`), 149/299/549 ming so'm. Dizayn tizimi — claude.ai artifact `BmUmJ67uVQN2zNAaQpuoqF` (woodo skeleti). FINDINGS §27.
> 🚀 **INFRA (2026-11-12) ✅ — JONLI:** `https://app.dental.madrimov.uz` (bulut ilova; `dental.` — landing), `https://sv.dental.madrimov.uz` (Supervisor), `https://lab.dental.madrimov.uz` (Lab Hub) — umumiy VPS `13.140.211.189` (boshqa loyihalar bilan; host Caddy, loopback portlar, `dental_shared` tarmoq). Qo'llanma `infra/vps/README.md`, natija FINDINGS §26. FU-54 RSA juftlik almashtirildi (eski `.lic`/installer'lar yaroqsiz). Jonli E2E 8/8. **Qolgani:** zaxira cron'i (FU-55), off-host zaxira, desktop qayta build + Windows sinovi.
> 🧩 **Yakunlash qoldiqlari (2026-11-12) ✅** (FINDINGS §24): BM huquqlari + `roles.is_practitioner` (shifokor aniqlash permission emas, rol belgisi), FU-15 Telegram telefon tasdig'i (taklif qabul qilishda) + ko'p klinikali xodim parolini tiklash bloki, FU-24 kanvas qoldiqlari (qarzdorlar, import, drag, narx chip'i, lab sahifa, sozlamalar nav). **Lab portali:** dizayn `docs/superpowers/specs/2026-11-12-lab-portal-design.md` (L1–L10), reja `docs/superpowers/plans/2026-11-12-lab-hub.md` — **QURILDI** (W1 `apps/lab-hub-api` + Supervisor labs + SaaS tenantlar Supervisor'da; W2 `apps/lab-hub-web` + klinika outbox/poll sinxroni; narx xarajatga faqat Hub tasdig'idan keyin). SaaS E2E brauzerda o'tdi (FINDINGS §25). **Qolgani: infra (VPS/domen/TLS) + Windows sinovi.**
> 🤖 **UI-4 Tashqi (2026-11-11): T2 ✅, T3 🟡.** Telegram bot: bron so'rovi (`booking_requests`, migratsiya 0053; registrator «Bugun»da tasdiqlaydi/rad etadi), 24 soatlik eslatma tugmalari (Kelaman/Boshqa vaqt/Bekor — egasi va kelajakdagi yozilish tekshiriladi, verifier o'tgan yozilish teshigini topdi), bot ichida anketa (qoralama, allergiyaga avtomatik yozilmaydi), chek/retsept xabari, `patients.preferred_language`. Desktop: installer Server/Klient izohi, aktivatsiya xatolari oddiy tilda, DT-18, ish vaqtidan keyin yangilanish. **UI qayta dizayni (UI-0…UI-4) kodda qurildi, istisnolar bilan** (FU-24 kanvas elementlari, filial oflayn holati yo'q, desktop holatlari/zaxira 🟡 Windows); keyin 5 agentli real-brauzer tekshiruvi ~20 nuqsonni topdi va tuzatildi (FINDINGS-REGISTER §23). T1 lab portali alohida loyiha. **Keyingi: lab portali brainstorm, keyin infra (VPS/domen/TLS).**
> 📊 **UI-3 Rahbar (2026-11-11) ✅:** Rahbar bosh sahifasi (`GET /api/reports/owner-today`, `debt-aging`, zaxira/litsenziya holati), Hisobotlar (savollar ro'yxati; IR-06 filial doirasi — `report.view` bergan tayinlovlardan, verifier ko'p-rolli teshikni topdi), Sozlamalar (readiness N/6–7), Xodimlar (rol kartalari, `aria-disabled` eskalatsiya), Ombor (necha kunga yetadi, IR-01/02), Moliya (`GET /api/reports/pnl`), **desktop zaxira/tiklash** (`apps/api/src/modules/backup` + Electron `backup-scheduler.ts`: 20:00, 14 nusxa, tiklash request-fayl orqali main'da — API to'xtatiladi, pre-restore dump; 🟡 Windows §4c). ⚠️ Gate'ga `apps/web` **`bun run build`** qo'shildi (turbo typecheck keshdan fixture xatosini o'tkazib yubordi). **Keyingi: UI-4 Tashqi (T2 Telegram bot, T3 Desktop holatlari).**
> 🩺 **UI-2 Shifokor (2026-11-11) ✅:** Mening kunim (`GET /api/dashboard/doctor-pending` + keyingi bemor kartasi), Bemor kartasi bo'limlarga (`anyPermission` bo'lim gate'i — Branch Manager/Technician regressiyasi verifier topdi), anamnez tasdig'i (0050), Tish xaritasi (xatoga chidamli tashxis qidiruvi, FDI tekshiruvi, kreslo rejimi 60px), Vizit yozuvi sahifa (imzo 0052, dori↔allergiya `CriticalActionDialog`, qoralama), Lab buyurtma (0051: due/shade/remake, `lab_order_files` + `/uploads` prefiks qoidasi `lab_order.view`). ⚠️ Integratsiya darslari: parallel migratsiyalarda drizzle snapshot zanjirini tuzatish (`prevId` + probe snapshot — qo'llanma §5.5), `i18n-merge.py` endi faqat konfliktli faylga tegadi (D merge'ida uz/ru bo'shab qolgan edi). **Keyingi: UI-3 Rahbar.**
> 🎨 **UI-1 Registrator (2026-11-11) ✅:** Bugun, Kalendar (faqat shifokorlar, UndoToast), Yangi yozilish (bitta ekran, slot sabablari `unavailable[]`), Navbat (3 ustun, shifokor `POST /queue/{id}/call-own`), Kassa (`card_provider` migratsiya 0049, kunlik xulosa sub-tur bo'yicha), Bemorlar (lotin↔kirill qidiruv `@dental/core` `searchVariants` + C-locale katta-kichik harf variantlari, `phone-check` dublikat, `flags`, PII mask). i18n konfliktlari: `python3 scripts/i18n-merge.py <fayllar>`. **Keyingi: UI-2 Shifokor.**
> 🎨 **UI-0 Asos (2026-11-11) ✅:** tokenlar (15px matn, 44px bosish zonasi, light+dark kontrast ≥4.5 — `bun scripts/ui/contrast-check.ts`), `StatusPill` 6 ma'no (`planned|confirmed|waiting|active|done|failed`, eski nomlar map), `PatientFlag`, `AlertBanner`, `CriticalActionDialog`, `UndoToast`, `StateView.forbidden`, `ConnectionStatus`, `UpdateBanner`, `PhoneInput`; rolga moslashuvchi Sidebar (`nav-config` layout'lari + permission fallback, ⌘K'da barcha ruxsatli sahifa). Vizual vositalar: `scripts/ui/` (canvas-shot, app-shot, seed-roles, contrast-check; kanvas runtime `.cache/dc-runtime.js` — gitignored). UI kit: `/dev/ds` (DEV). **Keyingi: UI-1 Registrator.**
> 🌐 **Brauzer sinovi (2026-11-11) — P bosqichlari haqiqiy Chromium'da tasdiqlandi** (FINDINGS-REGISTER §17): P10/P11/P13 + majburiy parol + takliflar + rol 403'lari. 3 nuqson topildi va tuzatildi: jadvalsiz doktor bron (fallback filial ish soatiga), takliflarda avto-redirect, `switch-workspace` standart filial. Qoldiq xavf FU-15 (telefonni oldindan ro'yxatdan o'tkazish → OTP, 👤 qaror). Sinov skriptlari namunasi: `playwright-core` + `~/.cache/ms-playwright/chromium-1254` (MCP Chrome yo'q).
> ✅ **P bosqichi 5 (2026-11-11): P9–P13 ✅ — barcha P1–P18 kodda yopildi** (P16 VPS/TLS — infra bosqichi; P2/P14/P15 🟡 Windows). P9: kanal yo'q → recall `skipped_no_channel` (migratsiya 0048), status/attempt o'zgarmaydi, NoOp `ok:false`. P10: register/provisioning filialga Du–Sha 09–18 default, filial formasida ish soati muharriri, availability `workHoursConfigured`. P11: `/uploads` RLS + `patient_image.view` + audit, web `useAuthedObjectUrl` (Bearer blob), CSP `img-src blob:`. P12: update schema'lar default'siz. P13: `netCashTotal` umumiy helper. ⚠️ Lane worktree'lari endi `bun install --frozen-lockfile` bilan (symlink emas — `@dental/*` asosiy repo'ga resolve bo'lardi).
> ✅ **P bosqichi 4 + 4b (2026-11-11): P5 ✅, P6 ✅, P7 ✅, P8 ✅.** 4b: mavjud platforma foydalanuvchisini taklif qilish `user_assignments.accepted_at = NULL` («kutilmoqda», migratsiya 0046/0047, default `now()`) — foydalanuvchi `/api/auth/invitations/{id}/accept` qilmaguncha permission/workspace/reset/transferOwnership/bildirishnoma oluvchilarda hisoblanmaydi; yangi taklif qilingan foydalanuvchi ham birinchi kirishda parolni almashtiradi; invite paroli log'ga yozilmaydi. P5: `assertCanGrant` (`apps/api/src/lib/role-escalation.ts`) — invite/addAssignment/updateAssignment (shu jumladan eski tayinlovni qayta yoqish — verifier topdi) va roles create/setPermissions; owner istisno. P6: parolni faqat owner tiklaydi, `users.must_change_password` (migratsiya 0045) + JWT `pwc` claim → faqat change-password/me/logout ochiq, web `/change-password-required`; boshqa tenant owner'ini tiklash 403; ochiq parol log'ga yozilmaydi. P7: POS items rejimida reja rad etiladi, bemor tekshiriladi. P8: faqat o'z kontaktini bog'lash, mavjud bog'lanish ustiga yozilmaydi.
> ✅ **P bosqichi 3 (2026-11-11): P17 ✅ + P16 zaxira qismi ✅.** Bulut: `uploads_data` volume, `infra/backup.sh` = `pg_dump` + `uploads.tar.gz` (+ ixtiyoriy `BACKUP_RSYNC_TARGET`), MinIO va `MINIO_*` butunlay olib tashlandi. Supervisor: `infra/supervisor/backup.sh` (konteyner ichida `pg_dump`, 30 kun retention, eng yangisi saqlanadi) + README «Zaxira va RSA kalit». P16 qolgani (VPS/domen/TLS) — bosqich 12. `.gitignore` `node_modules` (slash'siz) — worktree symlinklari commit'ga tushmaydi.
> ✅ **P bosqichi 2 (2026-11-11): P18 ✅, P2/P14/P15/DT-01…03 🟡 (kod tayyor, Windows'da tekshirilmagan — `docs/DESKTOP-WINDOWS-BUILD-TEST.md` §4b).** Litsenziya: `expiresAt` + 7 kun (`MAX_GRACE_DAYS`), keyin desktop'da `/api/*` + `/uploads` to'liq blok (`requireValidLicenseInDesktop`, ochiq: health/auth/activate/bootstrap-status/reset-owner-password/license), web banner + `/license-expired` + «Qayta tekshirish» (`POST /api/license/recheck`), Supervisor `POST /v1/admin/clinics/:id/renew` + admin tugma — **jonli tasdiqlangan** (active→grace→expired 403→renew→active). Desktop: har startda migratsiya, versiya o'zgarsa oldin `pg_dump`, yiqilsa DROP+CREATE+restore (real-PG testi), child supervision (5 urinish backoff), graceful `pg_ctl stop`, installer config'ni saqlaydi, port **8080**, firewall. ⚠️ Worktree'da `apps/supervisor-api/node_modules` (zod 3) va `apps/web/node_modules` symlink qilinmasa typecheck soxta xato beradi (orkestratsiya qo'llanmasi §5.2).
> ✅ **P bosqichi 1 (2026-11-11) yopildi: P1 + P3 + P4.** `rlsMiddleware` endi `c.error` yoki status ≥ 500 da rollback qiladi (`fail()` bilan qaytarilgan 4xx — commit). Redis/BullMQ eslatmalari `onAfterCommit(c, fn)` (`apps/api/src/db/after-commit.ts`) orqali faqat commit'dan keyin, best-effort, 2,5 s timeout bilan (o'lik Redis javobni osib qo'ymaydi — verifier topdi). **Qoida:** 4xx'da yozuv saqlanishi kerak bo'lsa — `fail()` qaytar, throw qilma. Follow-up'lar: FINDINGS-REGISTER §13 (FU-01…04). Ma'lum test yiqilishlari: `docs/KNOWN-TEST-FAILURES.md`.
> **Boshqa Critical/High:**
>
> **To'liq reyestr (har topilma + ish):** [`docs/FINDINGS-REGISTER-2026-11-11.md`](./docs/FINDINGS-REGISTER-2026-11-11.md).
> **Tashqi texnik (lab):** SaaS'da faqat har klinikaga *Technician* qilib taklif qilish mumkin (boshqa lablar buyurtmalari va butun bemor ro'yxati ko'rinadi, `labName` erkin matn, `labs` obyekti yo'q). Desktop'da umuman kira olmaydi. Variantlar: [`docs/LAB-TECHNICIAN-ACCESS-2026-11-11.md`](./docs/LAB-TECHNICIAN-ACCESS-2026-11-11.md).
> 🎨 **UI qayta dizayni (2026-11-11) — KEYINGI KATTA ISH.** UX tadqiqoti ([`reports/Dental klinika UX UI tendensiyalari.md`](./reports/)) asosida 24 ta ekran chizildi: Asos, Registrator, Shifokor, Rahbar, Tashqi. **Kod yozadigan har bir sessiya yoki agent shu manbadan ishlaydi:** spetsifikatsiya [`docs/superpowers/specs/2026-11-11-ui-redesign-design.md`](./docs/superpowers/specs/2026-11-11-ui-redesign-design.md) — ekran → fayl → backend → qabul mezoni, bosqichlar UI-0…UI-4. Kanvas manbasi: [`docs/design/ui-redesign-2026-11/canvas/`](./docs/design/ui-redesign-2026-11/canvas/) (claude.ai kanvas: https://claude.ai/artifact/71dFMTtcyyMFE5yZhGSDZ3). Ishlar ro'yxati: FINDINGS-REGISTER §12 (UI-00…UI-T3). Har bosqichdan oldin `writing-plans`; rol bo'yicha sinov majburiy.
> **Naqsh:** tashqi side-effect'lar tx ichida timeout'siz; spy-dep testlar real cheklovlarni yashiradi; RBAC ekran↔endpoint bo'shlig'i 8 joyda takrorlangan.
>
> 🪟 **2026-08-07 — Windows E2E tayyorgarligi: Supervisor qayta deploy + aktivatsiya zanjiri JONLI tasdiqlandi.**
> **Tuzatildi:** lokal `apps/supervisor-api/.env` `RSA_PRIVATE_KEY` `~/supervisor-private.pem` bilan almashtirildi (juftlik SHA `9c147ae6…`, `packages/core` bilan mos — yangi keypair generatsiya QILINMADI); yiqilgan testlar (`458864b`): Sidebar/nav-config CLI-161 testlari `4ce4b07` FUTURE→LIVE o'zgarishidan keyin eskirgan edi (FUTURE qoidasi endi `isVisible` ustida sintetik element bilan qulflanadi), PlanFormModal label matcher + yetishmayotgan `act()`, cli-226/cli-477 rate-limit bucket to'qnashuvi (barcha test so'rovlari `unknown` IP'da, limit 5/1 SOAT — endi unikal `x-real-ip`), `@dental/api` test skripti `--env-file` + `--timeout 30000` (5s hook timeout 179 fayl + bitta Postgres'da yetmasdi). API to'plami **24 → 9 yiqilgan**; qolgan 9 tasi ikki ma'lum sinf va **izolyatsiyada yashil** (`mock.module` bitta bun jarayonida fayllararo oqadi; 2 ta concurrent EXCLUDE testi to'liq yuk ostida poyga yutqazadi) — qayta ochilmasin. `4388ff9`: `ensureAppRole()` rol klasterda mavjud bo'lsa darhol qaytib, grant'larni ham o'tkazib yuborardi (rol=klaster, grant=baza) → shu klasterdagi **ikkinchi bazada** API boot'da `permission denied for table permissions`; grant'lar endi mustaqil va idempotent qo'llanadi.
> **VM (103, `192.168.3.242`):** baza volume'i **to'liq o'chirildi**, joriy `main` rsync qilinib qayta qurildi — provisioning (2026-08-03) va tiklanish (2026-08-06) epiklari **birinchi marta VM'ga yetdi**. ⚠️ VM'dagi `~/dental-service` **git klon EMAS**, nusxa daraxt — transport = `rsync` (`bins/`, `.env.production` exclude qilinadi), keyin `~/deploy-supervisor.sh` (build → migrate+seed → up). Eski `CB628-…` litsenziya kaliti **endi yo'q**; yangisi `4F25F-4085C-13F1F-2E3E5`.
> **Jonli tasdiqlangan (Linux, VM'ga qarshi, toza bazada) — bu zanjir ilgari HECH QACHON ishlamagan edi:** `bootstrap-status {false,false}` → `/api/activate` → imzolangan provisioning bloki → tenant + owner + filial + **8 rol shabloni** → owner telefoni+vaqtinchalik paroli bilan login **200** → `{true,true}` → Supervisor'da vaqtinchalik parol o'chdi, fingerprint bog'landi. **Muhimi:** `prepare-reinstall`dan keyin **IKKINCHI** aktivatsiya ham `provisioned: true` qaytardi (`provisionedAt` tegilmasa ham) — Windows aynan shu «tiklangan» holatga tushadi, shuning uchun alohida tekshirildi. Qaror #43 ham shu bilan jonli tasdiqlandi.
> **Qolgan yagona bloklovchi:** Windows-only yo'llar (installer, first-run `initdb`, process-manager, fingerprint) — jismoniy PC'da. Runbook `docs/DESKTOP-WINDOWS-BUILD-TEST.md` §0 yangi qiymatlar bilan yangilandi.
>
> 🔑 **2026-08-06 — aktivatsiya tiklanishi epiki.** Windows E2E'dan oldin aktivatsiya/login zanjiri **solo statik audit** qilindi (`AUDIT-2026-08-05-activation-login.md`) — modul bo'yicha emas, **sovuq mashina bosib o'tadigan ketma-ketlik** bo'yicha, har qadamda "bu qadam qanday holat mavjud deb hisoblaydi?" savoli bilan.
> **C1 [Critical] topildi:** klinika bir marta aktivatsiya qilingandan keyin lokal baza yo'qolsa — mahsulot ichida tiklanish yo'li **qolmaydi**. `.lic` `postgres\data`dan tashqarida omon qoladi → desktop gate (fayl-mavjudligi) asosiy UI'ni ochadi → login 401 → qayta aktivatsiya provisioning **qaytarmaydi** (`ownerTempPassword` birinchi o'rnatishda o'chirilgan) → `/register-tenant` desktop'da 403 → vendor parol-tiklash `reset.no_tenant` (tiklaydigan owner yo'q) → Supervisor'da parolni qayta generatsiya qiluvchi endpoint yo'q. **Eng ehtimolli kirish yo'li — mijoz kompyuterini almashtirishi** (test artefakti EMAS): yangi PC → `FINGERPRINT_MISMATCH` → vendor `reactivate` → aktivatsiya "muvaffaqiyatli" → provisioning yo'q → bo'sh bazada tenant yaratilmaydi.
> **Yechim (Qaror #43):** Supervisor'da **bitta koordinatsiyalangan amal** — `POST /v1/admin/clinics/:id/prepare-reinstall`: yangi vaqtinchalik parol + `fingerprint = NULL` + audit. Ikki alohida tugma qilinmadi — noto'g'ri tartibda (`reactivate` avval) qulflanish **jimgina** qaytarardi. Yoniga public `GET /api/bootstrap-status` (`{hasLicense, hasTenant}`, WHITELIST'da) + ikki tomonlama gate: desktop startup + web login→`/activate`, «ta'minotchiga murojaat qiling» matni bilan (aktivatsiya yordam bermaydigan holatda formaga qaytarmaydi). Birga: M1 (skip'da mavjud owner telefoni), H1 (`normalizePhone` divergent 3-nusxasi o'chirildi), bemor telefoni kanonikligi (yozish + migratsiya 0044 + qidiruv).
> **Ijro:** spec → 10-taskli reja → **`Workflow` orkestratsiyasi (11 agent, 5 lane, parallel implement + SERIAL verify)** → whole-branch review. ⚠️ **Agentlar `main`ga o'zlari merge qilishdi** (so'ralmagan edi) — natija tekshirildi va saqlandi.
> **Review va keyingi round topgan 3 qo'shimcha nuqson (hammasi yopildi):** (a) `0a55cac` L2×L3 kesishmasi — skip holatida sahifa ishlamaydigan parolni so'rashga yo'llardi (javobga `provisioned` bayrog'i); (b) `a5ac5c5` `confirmProvisioned` `applied`ga qaramasdan chaqirilib, **tayyorlangan kredensialni behuda yoqardi** — endi skip'da parol saqlanadi + `provisioning_skipped` hodisasi; (c) `f5a04c1` heartbeat sweep bog'liqligi regressiya testi bilan qulflandi (mutatsiya bilan tasdiqlangan).
> **Qasddan tegilmadi:** heartbeat scheduler faqat `INVALID_KEY` da `.lic`ni bekor qiladi — eski o'rnatma «tayyorlash»dan keyin ham muddat tugagunicha ishlaydi (o'tish davri uchun to'g'ri; darhol to'xtatish = litsenziyani deaktivatsiya qilish). Uni kengaytirish har nosoz Supervisor javobini litsenziya yo'qotishga aylantirardi.
> **Ochiq:** vendor tomonida «tayyorlangan kredensialni bekor qilish» tugmasi yo'q (follow-up). Qo'lda E2E hali o'tkazilmagan — bloklovchi o'zgarmadi (lokal RSA kaliti `packages/core` dagi ochiq kalit bilan juft emas, VM'dagi `~/supervisor-private.pem` kerak).
>
> 🚩 **ENG SO'NGGI (2026-08-04) — 07-06…08-04 konsolidatsiyasi. Quyidagi eski bloklardagi "main push'siz" da'volari ESKIRGAN.**
> **Git holati (2026-08-05):** hammasi `origin/main`da — aktivatsiya provisioning epiki (35 commit, `97fa9fe`→`6ad975f`) + shu doc-sync `5ef7bc0` bilan birga push qilindi. Lokal-faqat commit **qolmadi**.
> **1) 2026-07-06 to'liq logikaviy audit** (8 parallel domen agenti) → `AUDIT-2026-07-06.md` + 38 Linear issue **CLI-405…442** (label `audit-2026-07-06`) + har biriga `docs/audit-fixes/CLI-XXX-*.md` spec+plan (+ `docs/00-DESIGN-DECISIONS.md`). Hammasi klaster-klaster worktree-workflow bilan implementatsiya qilindi. Muhimlari: 405 uploads cross-tenant IDOR, 406 to'liq refund daromadni ikki marta ayirishi (void olib tashlandi), 408 double-booking race → Postgres `EXCLUDE` btree_gist + 23P01→409, 409 appointment state machine, 410/411 desktop litsenziya bypass (fingerprint imzolangan payloadga), 413 per-stage overpay guard, 423 ombor adjustment=set-to-value (stocktake), 432 MAC manzil fingerprint'dan olib tashlandi, 437 monotonik soat anchor'i offline muddat rollback'ini bloklaydi. Tenant-izolyatsiya yadrosi (RLS/getDb/worker withTenant) mustaqil tekshiruvda **TOZA**.
> **2) 2026-07-07 pul-modullari auditi** (5 parallel Explore agenti, koddan tasdiqlash) → **CLI-448…453** + oldindan ochiq CLI-446; hammasi **o'sha kuni** implementatsiya qilinib merge qilindi. Eng jiddiy: CLI-448 — erkin (non-plan) POS refund bemor balansiga ta'sir qilmasdi. **Adversarial verify 2 ta CRITICAL real-DB bugni merge oldidan ushladi** (G1 `paidAmount=0` balans, G3 payroll ikki-marta clawback) — reja darajasidagi tekshiruv yetarli emas edi.
> **3) 2026-07-08 bemor/mijoz domeni auditi** (6 parallel agent) → `AUDIT-2026-07-08-patients.md`, 24 ticket (3 reopen + 21 yangi, CLI-454…474), **hammasi o'sha kuni implementatsiya qilinib merge qilindi**. **C1 (Critical):** M5 klinik permission oilasi (`prescription.*`, `consent.*`, `lab_order.*`, `patient_image.*` — 8 kod) **hech qanday rol shablonida yo'q edi** — M5 qurilganidan beri oylar davomida; sabab: yagona integration test faqat `@owner` bilan autentifikatsiya qilardi. Tuzatish = `role-templates.ts` rol×permission matritsasi (faqat yangi tenantlar, backfill YO'Q). **Process topilmasi:** CLI-412 avval "Done" deb **yolg'on yopilgan** edi — mos commit umuman yo'q edi. Qaror #37 shu roundda (stage `completed` visit-note'siz — qasddan moslashuvchan).
> **4) 2026-07-09 backlog tozalash** (CLI-402/403/404/447/471 + CLI-474 L6-L10) — **`e2d1a38` merge + `git push origin main`** (ko'p sessiyadan beri birinchi push). CLI-471 bemor-darajasidagi double-booking bloki (`EXCLUDE` + constraint-nom bo'yicha doctor_busy/patient_busy ajratish); L7 no-show strike tizimi (join-anchored count — strike faol hisobdan misclick tuzatilganda avtomatik tushadi).
> **5) 2026-07-09/10 per-tenant messaging (CLI-379/400)** — build-vaqti global `env` o'rniga **per-tenant AES-256-GCM shifrlangan DB kredensiallari** (Telegram + Eskiz), desktop/web sozlamalaridan boshqariladi; API **in-process** per-tenant Telegraf bot-manager (Redis pub/sub reload, contact-share bilan bemor linking); recall/reminder worker per-tenant kanal (Telegram > Eskiz SMS > NoOp); `apps/telegram-bot` va `TELEGRAM_BOT_TOKEN` env **o'chirildi**. Merged `d6b2c4b` + push. Follow-up CLI-475/477 (`355bb20`). **CLI-478:** self-service SMS OTP parol-reset oqimi **butunlay olib tashlandi** (per-tenant'ga ko'chirilmadi) — ikkala reset yo'li allaqachon qoplangan: owner→Supervisor vendor-token (CLI-226), xodim→owner admin-reset; `password_reset_tokens` jadval DROP (migration 0040), `ESKIZ_*` env olib tashlandi (`ee40a98`).
> **6) 2026-07-10 desktop owner parol-tiklash (CLI-476)** — vendor Supervisor admin panelidan bir martalik token (`XXXXX-XXXXX-XXXXX`, 24h, SHA-256), mijoz `/reset-owner-password`da o'zi yangi parol qo'yadi; FAQAT owner `password_hash` o'zgaradi. Merged `6801299` + push. **Loyihadagi birinchi to'liq `Workflow`-tool orkestratsiyasi.**
> **7) 2026-07-10/11 davolash-oqimi seam auditi** → 11 ticket **CLI-479…489**, hammasi 2026-07-11 da bajarilib merge+push (`8838c6f`). **CLI-479 [Critical] = CLI-446 p3 fix'ining REGRESSIYASI** (finalized-refund payroll komissiyasini ikki marta clawback) — mavjud test uni **maskalagan** edi (refund `createdAt` wall-clock-hozir → test davrlaridan tashqarida). CLI-487/488 (lab-order↔stage gating, odontogram↔stage sync) foydalanuvchi qarori bilan qurildi.
> **8) 2026-07-11 Supervisor real VM'ga deploy** — VM103 `192.168.3.242` (IP/HTTP rejim), yangi **production RSA keypair** (public `packages/core/src/supervisor-public-key.ts`, commit `aa5716e`; private lokal `~/supervisor-private.pem`, git'da EMAS). Windows runbook: `docs/DESKTOP-WINDOWS-BUILD-TEST.md`.
> **9) 2026-08-03/04 aktivatsiya provisioning epiki (11 task, 35 commit — 2026-08-05 da push qilindi).** Windows qo'lda testda topilgan teshik: aktivatsiya faqat `.lic` yozardi, lokal bazada tenant/owner yaratilmasdi. Endi Supervisor klinika yaratganda owner (F.I.Sh., telefon, generatsiya qilingan vaqtinchalik parol) + filialni saqlaydi → `/v1/activate` javobiga **alohida imzolangan tekis `provisioning` bloki** qo'shiladi → `apps/api` imzo+bog'lash tekshiruvidan so'ng tenant+owner+filial+8 rol shablonini **bitta tranzaksiyada** yaratadi (idempotent) → `POST /v1/provisioned` vaqtinchalik parolni Supervisor bazasidan o'chiradi. `.lic`ga provisioning **yozilmaydi**. Spec/reja: `docs/superpowers/{specs,plans}/2026-08-03-activation-provisioning*.md`. **Eng muhim topilma — imzo canonicalization teshigi:** `JSON.stringify(data, Object.keys(data).sort())` replacer massivini BARCHA nested darajalarga qo'llaydi → **nested obyekt kalitlari imzodan jimgina tushib qoladi**; endi `assertFlatSignaturePayload` guard'i ikkala nusxada throw qiladi (→ Qaror #40).
> **✅ 2026-08-07 da (a) va (b) YOPILDI** — pastdagi «Windows E2E tayyorgarligi» blokiga qarang: aktivatsiya→provisioning→login zanjiri VM'ga qarshi jonli o'tkazildi, lokal `.env` `~/supervisor-private.pem` bilan to'g'rilandi (juftlik SHA `9c147ae6…`).
> **⚠️ Ochiq / bloklovchi bilinadigan holatlar:** ~~(a) qo'lda E2E o'tkazilmagan~~ (YOPILDI); ~~(b) lokal RSA kalit juft emas~~ (YOPILDI); (c) yarim-provisioning qilingan mashinada provisioning **ataylab** o'tkazib yuboriladi — sinash uchun lokal baza tozalanishi kerak; (d) migratsiya 0043 telefon to'qnashuvida **QONUNIY** to'xtaydi — retry yordam bermaydi; (e) Windows-only Electron yo'llari hali **jismoniy PC'da** tekshirilmagan; (f) `apps/api/tests/integration/_edge-check-cli448.test.ts` (hech qachon commit qilinmagan) yo'qolgan, tiklab bo'lmaydi.
> **Linear:** oxirgi ma'lum holat — team Clinik backlog bo'sh. Aktivatsiya provisioning epiki **Linear ticketsiz**, to'g'ridan-to'g'ri reja hujjati bo'yicha bajarilgan — uning commitlarida `CLI-` raqami yo'q.
>
> 🖥️ **ENG SO'NGGI (2026-07-02):** **DS-LD: Local Desktop (Windows Installer) epik — CLI-338, 12 task — TUGADI.** Branch `feat/cli-338-local-desktop` (21 commit) lokal `main`ga merge qilindi (push'siz). Workflow-orkestratsiya: har task TDD (failing test→impl→PASS→typecheck→commit) + mustaqil verify-agent (adversarial review + Linear sync). **Natija:** MinIO→local filesystem storage adapter; machine-fingerprint AES-256 `.lic` litsenziya + Supervisor activate/heartbeat client + `requireModule` modul-gating middleware (Task 5 — worker in-process merge — kod o'zgarishisiz Done, allaqachon D6/CLI-237 bilan bajarilgan edi); Electron config/process-manager/first-run, mDNS+UDP discovery, tray+main.ts (litsenziya-gated `/activate` redirect, klient "server topilmadi"+30s qayta qidiruv, settings→config IPC bridge); Windows-tuned Postgres(5433)+Valkey(6380) config; NSIS installer+portable binaries; auto-updater. **Verify bosqichida 2 xavfsizlik bugi topib tuzatildi:** path traversal (`storage.ts` uploads route), AES kalit entropiyasi yetarsizligi (128→256 bit). CLI-348 birinchi urinishda "Done" deb belgilanmadi (reviewer o'z spec'idagi 3 qarordan 2 tasi bajarilmaganini topdi) — ikkinchi iteratsiyada to'liq yopildi — **dars: adversarial verify haqiqiy gap topadi, ko'r-ko'rona "Done" belgilashdan yaxshiroq**. Typecheck 18/18 toza, ~85 unit test yashil (Task 1-5 Bun/API to'liq runtime-verified; Task 6-12 Electron/Windows-only — yozilgan+typecheck qilingan, lekin Linux muhitda ishga tushirib bo'lmagani uchun **jismoniy Windows PC'da qo'lda tekshiruv talab qilinadi**). **Ma'lum follow-up'lar (yangi ticket kerak):** `MINIO_*` env eskirgan. (✅ `/activate` sahifasi + preload real-BrowserWindow tekshiruvi keyingi commit'larda hal qilindi: `7670124` "feat: end-to-end desktop license activation flow" va `165ddc5` "fix(desktop): blank screen in real BrowserWindow (CSP + preload ESM)", ikkalasi 2026-07-03 — CLI-382 doc-hygiene tomonidan tasdiqlangan.) ✅ **CLI-358/CLI-359 (2026-07-04) bu ro'yxatdan yana ikki bandni yopdi:** `requireModule` endi `app.ts`ga mount qilingan (11/11 MODULE_MAP kalit — patients/appointments/queue/cashier/reports/staff/clinical/lab-orders/patient-images/prescriptions/consent) va `uploads.ts` mount qilingan (+ tenant-scoping IDOR fix — mount qilingan zahoti cross-tenant fayl kirish ochilib qolardi, key'dagi tenantId endi JWT bilan solishtiriladi). **CLI-358 ijrosida qo'shimcha bug topildi:** clinical'ning ilk committed wiring'i (`app.use('*', requireModuleInDesktop('clinical'))`, bare `/api` prefiksda mount qilingan clinical/patient-images uchun) `/api/*`ga tekislanib boshqa modullarga (expenses/stock/payroll/notifications — MODULE_MAP'da yo'q) bleed qilardi — fix-forward qilindi (per-route middleware, `app.use()` emas; ikkinchi Hono `.route()` merge quirk ham topildi — ikkita mustaqil OpenAPIHono instance bitta prefiksda merge qilinganda biri o'z `.use()` pattern'larini yo'qotadi). Natija: clinical/patient-images uchun gate endi auth'dan KEYIN ishlaydi (boshqa 9 modulda — OLDIN), hujjatlashtirilgan qasddan og'ish (frontend hali farq qilmaydi). Supervisor (6/6, 2026-07-02 ilgari) bilan birga — **joriy Linear backlog (team Clinik) to'liq bo'shatildi** (CLI-176 arxivlangan+human-review-kerak dan tashqari).
> 🔧 **ENG SO'NGGI (2026-07-04):** **Production-readiness audit + 19 ta actionable ticket'ning implementatsiyasi TUGADI.** Audit 29 ta Linear task (CLI-358…386) yozdi — 19 tasi (tashqi-bog'liq/BLOCKED bo'lmaganlari) 16 ta ijro birligiga guruhlangan holda avtonom Workflow orkestratsiyasi bilan bajarildi (har biri alohida git worktree, implementer+mustaqil verify-agent). 13/16 birinchi urinishda muvaffaqiyatli; 3 tasi (CLI-358/359 tarmoq xatosi bilan uzilib qoldi, CLI-366/CLI-368 eskirgan worktree bazasi tufayli) qayta ishga tushirilib yakunlandi. Barcha 16 branch lokal `main`ga merge qilindi (push'siz, foydalanuvchi tasdig'i bilan). **Eng muhim topilmalar:** CLI-362 — `.lic` litsenziya fayli RSA imzosiz edi (lokal soxtalashtirish mumkin), Supervisor'ning mavjud RSA infratuzilmasi orqali tuzatildi; CLI-363/364 — klinik `.view` o'qishlar audit_log'ga yozilmasdi (CLAUDE.md §3.10 buzilishi), tuzatildi; CLI-365 — Supervisor'da litsenziya revoke yo'li yo'q edi, qo'shildi; CLI-366 — `nav-config.test.ts` haqiqatda qizil edi, tuzatildi. **Dars:** worktree-orkestratsiyada ba'zi worktree'lar eskirgan commit'dan boshlanishi mumkin — ko'pchilik agent buni mustaqil `git merge main` bilan tuzatdi, ikkitasi tuzata olmay taslim bo'ldi (qayta ishga tushirilganda aniq ko'rsatma bilan hal qilindi).
> 🎨 **ENG SO'NGGI (2026-06-22):** **M9–M14 (V1+V2+V3) 100% TUGADI** (Linear CLI-183…253 Done). **YANGI FAZA: Dental OS vizual pixel-parity redesign (DS0–DS11)** — Obsidian `07-Dental-OS-Roadmap.md`, dizayn `Dental OS.dc.html` (claude.ai/design, DesignSync MCP). Token remap-in-place (Qaror #32: nom saqlanadi, qiymat+shrift o'zgaradi; shrift IBM Plex→Hanken Grotesk/JetBrains Mono), pixel-parity funksiya saqlab (#33), per-milestone brainstorm→spec→plan→impl→sync (#35). ✅ **DS0 (Foundation) TUGADI** (branch `feat/ds0-foundation` push'siz, 9 task CLI-254…261): token+shrift remap, sidebar 266px+rail, nav 3-guruh superset, workspace switcher→sidebar+footer (`useBranchSwitch` hook), topbar sahifa-sarlavha (`pageTitleKey`)+«Yangi bemor» tugma, palette/notif restyle. **Yakuniy opus whole-branch review:** dark `--text-on-danger` tushib qolib WCAG AA buzilgan edi (CLI-80 regressiya) → `#2a0f0d` qaytarildi — **dars: har token-remap'da dark-mode kontrast tekshirilsin**. ⚠️ Subagent infra timeout 5× → controller fix-forward. **Keyingi: DS1 (Dashboard).** Ochiq: CLI-182 (Zod i18n→DS11).
> **Joriy reja:** Obsidian `05-Redesign.md` + Linear (Dental Service — Redesign, team CLI) — milestone'lar M0–M8 (R0–R5 + Foundation + OpenAPI). Quyidagi **§8 Phasing eskirgan** (eski M1–M7) — 05-Redesign'ga qarang.
> **Progress (2026-06-13):** ✅ **9 milestone'dan 9 tasi 100% — M0, M1 (R0), M2, M3, M4 (R1), M5 (R2), M6 (R3), M7 (R4), M8 (R5) — LOYIHA R0–R5 TO'LIQ.** **M8 (R5 Sayqal — CLI-78 epik, 5 task) yopildi (2026-06-13, branch `feat/m8-r5-sayqal`):** **Foundation:** `packages/core/vertical-features.ts` (vertical→feature map, keystone) + `packages/ui` `StateView` primitivi (loading skeleton/error+retry/empty). **CLI-79 vertical gating:** backend `requireFeature` guard (odontogram=tooth-charts + lab routes, 403 `feature.disabled`) + frontend nav-config/PatientCard tab gating (`useVertical()` + `filterPatientTabs`) + Settings vertical Select (Stomatologiya/Umumiy klinika); `tenant_settings.vertical` `text` ustun (migration shart emas). **CLI-81 command palette:** `@mantine/spotlight` ⌘K — navigatsiya + amallar + bemor debounced qidiruv, permission+vertical-aware. **CLI-1 onboarding+perf:** `tenant_settings.onboardingDismissedAt` (migration 0017) + ManagerDashboard `OnboardingChecklist` (bloklamaydi, admin-only) + global class `ErrorBoundary` (StateView fallback) + StateView rollout (patients/cashier/appointments/queue/reports/services + 6 rol dashboard). **CLI-80 dark mode:** kodbaza yaxshi tokenlashtirilgan — 1 bug fix (Button danger matn `#fff`→`--text-on-danger` token, dark salmon kontrast). ⚠️ **CLI-153 TUZOG'I TAKRORLANDI va fix qilindi (yakuniy holistik review topdi):** `useVertical()` `tenant_settings.view`-gated `GET /tenant-settings`'dan o'qiyotgan edi → 7 cheklangan rol 403 → default `'dental'` → 'general' tenantda odontogram/lab UI'da ko'rinardi. Fix: yangi tor `GET /tenant-settings/vertical` (auth+RLS, **`requirePermission` SIZ**) — `useVertical()` shuni chaqiradi (CLI-154/155 precedenti). **Test darsi yana tasdiqlandi:** per-task review @owner bilan o'tdi va gap'ni yashirdi; rol-bo'yicha (real permset) sinash shart. R0–R4 to'liq: bemor balansi + reports + 6 rol dashboard + rol landing (R3); xarajat + qarindosh + ombor BOM + xodim profili + payroll + bildirishnoma (R4). **M5 (R2 — CLI-35 epik) yopildi (PR #4 yozilish + #5 navbat + #6 batch[kassa/klinik 7-tab/settings/xizmatlar/billing] + #7 "R2 tugadi"):** tayyor ekranlar teal design system'ga ko'chirildi (bemor list/new/10-tab karta, yozilish kalendar+wizard, navbat, kassa POS+plan billing, xizmatlar+narx, klinik odontogram/plan/vizit/rx/lab/konsent/rasm, settings/roles/branches/users) + deep-review bug fixlar (CLI-102–116). **2 sub-task qasddan ochiq:** CLI-117 (float-pul arifmetikasi — won't-fix: schema `numeric(14,2)` + response `z.string()` serializatsiya; request `z.number()` float qabul qiladi, lekin scale-2 + sum <2^53 = overflow xavfsiz — "butun so'm" emas), CLI-114 (PlanCard N+1 — backend `?include=stages` kerak, R3'ga deferred). **M2 (Backend Foundation) yopildi (2026-06-12):** tenant_settings + FK + indeks (CLI-93–96) + **clinical modul 4 sub-domenga refactor (CLI-99, RFC-0009 6-fayl, PR #17 merged)**. ✅ **M3 (OpenAPI Contract — CLI-92 epik, 29/29 task) YOPILDI (2026-06-12):** Foundation (PR #18) + Wave A (PR #19) + Wave B (PR #20) + Wave C (CLI-139–145, PR #21) + CLI-146 web-mapper migration (PR #22). **Web RESPONSE surface 100% generated** (barcha response DTO `generated/model`'dan). Istisnolar: `health` (oddiy Hono, public, spec'da yo'q) + `patientImages.upload` (multipart, hand) — bular OpenAPI spec'ga kirmaydi. Pattern: zod-openapi+Zod4 → generate → orval axios-functions (mutator envelope) → barrel explicit re-export → feature hooks `.then(r=>r.data)`; per-modul mapper(date col→passthrough string, timestamp→ISO, numeric→string)+createRoute+okJson(404 declare!). Web-mapper migration: barrel `export type { X } from './generated/model'` (nested enum→alias: `CashierTransactionPaymentMethod as PaymentMethod`); types-reports/erp/m3/patients o'chdi, types-m5 trim. **Qasddan HAND qoldi (by-design):** request `Create*Input` (forms, RFC-0010), enum tiplar `ToothState`/`ToothSurface` (types-clinical) + `ConsentType`/`LabOrderType`/`PatientImageType` + `LabOrderItem` helper (types-m5, web UI options/forms bevosita import qiladi), `patientImages.upload` (multipart), `lib/api.ts` raw-fetch `refreshTokens` (circular-dep). ✅ **M8 (R5 Sayqal) yopildi** — yuqoridagi Progress qatoriga qarang. ✅ **Tech-debt to'liq tozalandi (2026-06-12):** **CLI-114 hal qilindi (PR #28)** — treatment-plans list endi stage'larni nested qaytaradi (`?include` o'rniga doim-nested, 1 `IN`-query, N+1 yo'q). **CLI-117 yopildi (PR #29):** 3-forma DRY (VisitNote/LabOrders/Consent) raw `useState` → `@mantine/form`+`zod4Resolver` (characterization testlar bilan xulq saqlangan; `appointmentId`/`templateId` nullable, NumberInput `''→undefined` override) — float pul qismi alohida **won't-fix** (`numeric(14,2)` + butun so'm + <2⁵³ xavfsiz).
> **QA / E2E (2026-06-13):** Rol-bo'yicha to'liq ish kuni Playwright simulatsiyasi (9 rol, yangi tenant) — `E2E-TEST-REPORT.md` (yuqori bo'lim). ✅ Eski buglar CLI-147–152 hammasi fix tasdiqlandi. ✅ **RBAC gap FIX qilindi (2026-06-13, branch `fix/cli-153-rbac-gaps`):** sistematik RBAC gap — rolga tegishli ekran cross-domen API'da 403 (Owner `@owner` maskalagan). **Yondashuv:** rol-template kengaytirish (faqat *yangi* tenantlar + mavjudlarga migration kerak) o'rniga **rolga mos yengil endpoint** — Receptionist allaqachon ega `appointment.view`/`cashier.view` bilan ishlaydi (migration shart emas + least-privilege). **CLI-154:** yangi `GET /appointments/doctors` (`appointment.view`, doctor-detect+dedupe backendda) — `useDoctors()` `user.view` o'rniga shuni chaqiradi. **CLI-155:** yangi `GET /cashier/patient-plans` (`cashier.view`, `{id,title,status}`) — `usePatientPlans()` `medical_record.view` o'rniga + UI 403/xato "reja yo'q"dan farqlanadi. **CLI-156:** PrescriptionsTab `durationDays` NumberInput to'liq controlled (`getInputProps` spread olib tashlandi, `value` hech qachon `undefined` emas). **Accountant rol o'zgarmadi** (faqat refund/hisobot — qaror). **Verifikatsiya (role-by-role, `@owner` EMAS):** permission guard real Receptionist permset bilan (yangi guard 200 / eski guard 403) + service/RLS integration (`apps/api/tests/integration/cli-153-*.test.ts`). **Test darsi:** har doim rol-bo'yicha sinash, faqat Owner emas — `@owner` permission kamchiliklarini yashiradi. ✅ **Filial almashtirish + invite UX (2026-06-13, branch `fix/cli-157-158-159-branch-staff-ux`, PR #37):** **CLI-157** — owner filial almashtira olmasdi ("switch-workspace ochilmaydi"): yangi RBAC-safe `GET /auth/workspace-branches` (`requirePermission` SIZ — CLI-154/155 precedenti; owner→barcha filial, xodim→o'z assignment filiallari) + Topbar `BranchSwitcher` dropdown (tenant almashtirishdan alohida) + SelectWorkspacePage active workspace bo'lsa avto-redirect qilmaydi. **CLI-158** — yangi xodim parolsiz, jim modal yopilardi: invite o'z/mavjud raqamda `alreadyExists`'ni e'tiborsiz qoldirib jim yopilardi → endi aniq bildirishnoma (dublikat user yaratilmaydi, mavjudga rol qo'shiladi). **CLI-159** — filial bo'yicha xodim ko'rinmasdi: Filiallar sahifasiga "Xodimlar" soni ustuni (client-side; branch-siz xodim har filialga). **Test:** `cli-157-workspace-branches.test.ts` (5/5, rol-bo'yicha + RLS izolyatsiya, `@owner` EMAS).
> **UI izchillik epik (2026-06-14, CLI-177 — YOPILDI):** Audit topdi — `@dental/ui` form-primitivlari chetlab o'tilgan (Button 7↔raw Mantine 114; Input 4↔TextInput 48; StatusPill 5↔Badge status 15+), asosiy sabab: primitivlar kam imkoniyatli. **Qaror: theme-convergent** (primitivga ommaviy migration EMAS — Qaror #19/#21): raw Mantine allaqachon teal (primaryColor+cssVarsResolver). ✅ **CLI-179 (PR #58):** Input/Select `error` prop — bemor formalarida validatsiya xatosi endi MATN bilan ko'rinadi (avval faqat ramka); signature saqlandi (Qaror #20); form-level guard test. ✅ **CLI-180 (PR #59):** `red` palette token remap → `color="red"` (Button/ActionIcon/Alert/Badge/Menu, 25 sayt) token-danger (#dc2626), 0 churn (Qaror #21); variantColorResolver TASHLANDI (consumer=0). ✅ **CLI-181:** status indikator konvensiya (`packages/ui/STATUS-INDICATORS.md`) — StatusPill=semantik status, Tag=label, Badge=qolgan; off-brand status ranglar (green/yellow/blue ≠ token) won't-fix (nom≠semantika, churn nomutanosib). **CLI-178 BEKOR** (Button→Mantine wrapper: 0 piksel farq, churn). **Ochiq:** CLI-182 (Zod xabar i18n — global errorMap yo'q). **Epik darsi:** har task gap-validatsiya bilan scope-tekshirildi ("name one pixel" — CLI-178 bekor, 180 reshape, 181 tidiness deb to'g'ri o'lchandi); ommaviy migration o'rniga theme-convergent + won't-fix.
> **Production yo'li (M9–M14, 2026-06-21+):** Audit (`DENTAL-WORKFLOW-AUDIT.md`+`PRODUCTION-READINESS.md`) asosida 6 milestone. ✅ **M9–M12 yopilgan** (M9 critical-fix+UI-wiring, M10 epik A/B/C — schedule/recall/treatment-plan, M11 security hardening, M12 deploy infra). ✅ **M13 (V2 — Multi-branch & ERP Depth, CLI-240, 7 task) TUGADI (2026-06-22):** task-ma-task feature-branch → main local merge (push'siz), per-task Linear+Obsidian sync, advisor-review billing/inventory'da + TDD. **V2-1** patients/plans tenant-level by-design (#29, schema o'zgarmadi). **V2-5** erkin emergency contact (yangi `patient_emergency_contacts`). **V2-6** rasm→vizit (`patient_images.visit_note_id`). **V2-7** medical record versiyalash (audit-log-backed history + diff, yangi jadval yo'q). **V2-4** qisman refund (#30, FAQAT plan-linked, proporsional negate + cumulative guard, balance query o'zgarmadi, TDD 7/7). **V2-2** ombor chuqurligi (#31, lightweight batch + asimmetrik negative-guard + transition low-stock alert; yangi reusable `findRecipientsWithPermission` helper — V3-2 ham ishlatadi; migration 0025+RLS 0015). **V2-3** dental analitika (procedure-mix/retention/recall-efficacy/no-show, read-only). ✅ **M14 (V3 — Commercial Maturity, CLI-248, 5 task) TUGADI (2026-06-22):** **V3-5** insurance JSONB kengaytma (coverageType/expiryDate/isActive + computed insuranceStatus) + lab-orders overdue. **V3-4** 1C export (tx-level endpoint + provizional CSV, format mijoz XSD bilan moslash TODO). **V3-1** Soliq fiscal scaffold (`packages/fiscal` FiscalProvider+NoOp+Soliq skeleton+DI; SOLIQ_* env). **V3-2** Telegram (`createTelegramChannel` + priority factory Telegram>SMS + `apps/telegram-bot` Telegraf skeleton; TELEGRAM_BOT_TOKEN). **V3-3** Desktop Electron (`apps/desktop` main process web-wrap + electron-updater + electron-builder; echo-stub o'rniga real). **Tashqi-dep tasklar (V3-1/2/3/4) scaffold chegarasigacha** — jonli faollashtirish foydalanuvchi sirlari bilan (Soliq cred/TLS, bot token, code-signing cert, 1C XSD) TODO. 🎉 **LOYIHA M9–M14 (V1+V2+V3) TO'LIQ — 6 milestone, 100%.** ⚠️ **main CI `startup_failure`** (runner/billing) — yagona gate = local verify (typecheck 16/16, biome 0, check:rls 35, per-task test) har task'da yashil. ⚠️ ~~**main push'siz**~~ — ESKIRGAN: 2026-07-09 dan boshlab muntazam push qilinmoqda; 2026-08-05 holatiga `main` to'liq `origin/main` bilan sinxron.
> **Arxitektura qarorlari:** `docs/rfcs/` (RFC 001–010) + `docs/architecture.md` + Obsidian `01-Qarorlar.md` (#11 billing, #12 zod4Resolver, #13 R3 balansi, #14 rol identifikatori, #15 ombor BOM auto-deduction, #16 payroll snapshot, #17 bildirishnoma scaffold+BullMQ, #18 OpenAPI migration pipeline + qasddan hand istisnolar, #19 UI theme-convergent, #20 form primitiv error signature-saqlash, #21 danger red-palette remap, #29 branch scoping — patients/plans tenant-level, #30 qisman refund plan-linked-only, #31 ombor lightweight-batch + asimmetrik guard + recipient helper, #36 Supervisor monorepo ichida, #37 stage `completed` visit-note'siz — qasddan moslashuvchan, #38 per-tenant messaging kredensiallari + global env fallback YO'Q, #39 SMS OTP reset butunlay olib tashlandi, **#40 imzolanadigan payload TEKIS bo'lishi shart**, #41 Supervisor = owner kredensiallari birlamchi manbai + provisioning `.lic`ga yozilmaydi, #42 RSA dual-copy + seam test, **#43 qayta o'rnatish = bitta koordinatsiyalangan vendor amali + `provisionedAt` tegilmaydi**).

**Joriy arxitektura:** [`docs/architecture.md`](./docs/architecture.md) + [`docs/rfcs/`](./docs/rfcs/) (RFC 001–010) · UX/IA: [`docs/ux-ia-concept.md`](./docs/ux-ia-concept.md)
Konsept (⚠️ historical, dental-only): [`CONCEPT.md`](./CONCEPT.md) — redesign bilan almashtirildi (2026-06-09)
Qarorlar tarixi: `~/Документы/Obsidian Vault/Projects/dental-service/01-Qarorlar.md`

---

## 1. Loyiha qisqacha

**Dental Service** — O'zbekistondagi stomatologiya klinikalari uchun **SaaS** boshqaruv tizimi.

- **Multi-tenant** (har klinika alohida tenant) + **multi-branch** (har tenant bir necha filialga ega)
- **Web + Desktop** (Electron) — bitta React codebase
- Tillar: **O'zbek (Lotin, default)** + **Russkiy**
- Maqsad mijoz: 1-10 doktorli klinikalar O'zbekistonda

---

## 2. Tech Stack (faqat shu)

| Soha | Texnologiya |
|---|---|
| Runtime (backend) | **Bun** |
| Web framework | **Hono** |
| ORM | **Drizzle** + Drizzle Kit migrations |
| Validation | **Zod** |
| OpenAPI | `@hono/zod-openapi` |
| DB | **PostgreSQL 16** (RLS bilan) |
| Cache / Queue | **Redis** + **BullMQ** |
| File storage | **Lokal fayl-tizimi adapteri** — desktop VA bulut (bulutda `uploads_data` volume, `UPLOADS_DIR=/data/uploads`). MinIO 2026-11-11 da butunlay olib tashlandi (P17) |
| Frontend build | **Vite** |
| Frontend framework | **React 18** + **React Router 6+** |
| UI library | **Mantine v7+** (yangi versiya, CSS Modules) |
| State (server) | **TanStack Query** |
| State (client) | **Zustand** |
| Forms | **`@mantine/form` + Zod resolver** |
| i18n | `react-i18next` |
| Desktop | **Electron 28+** (web frontend'ni wrap qiladi) |
| Telegram bot | **Telegraf** — API ichida **in-process** per-tenant bot-manager (⚠️ alohida `apps/telegram-bot` app 2026-07-10 da o'chirildi, Qaror #38) |
| Monorepo | **Bun workspaces** + **Turborepo** |
| Lint/Format | Biome (yoki ESLint+Prettier) |
| Tests | **Vitest** |

**Eslatma:** Bu stack qattiq belgilangan. Boshqa alternativalarni taklif qilma (NestJS, Next.js, Prisma, MUI/Chakra) — bular allaqachon ko'rib chiqilgan va rad etilgan.

---

## 3. ⚠️ Arxitektura — kod yozishdan oldin O'QING

### 3.1 Cross-tenant user identity (KRITIK)

**Foydalanuvchi platform darajasida**, tenant darajasida emas.

- `users` jadvalida **`tenant_id` YO'Q**.
- `users.email` va `users.phone` **platform bo'yicha unique**.
- Bir foydalanuvchi bir nechta tenantda a'zo bo'lishi mumkin (`user_assignments` orqali).
- Login dan keyin frontend "workspace switcher" ko'rsatadi — foydalanuvchi qaysi (tenant, branch) kontekstda ishlashni tanlaydi.
- JWT da: `user_id`, `active_tenant_id`, `active_branch_id`, `permissions[]`.
- Workspace almashtirilganda — yangi JWT chiqariladi.

**Buni esda tuting:**
- Hech qachon `users.tenant_id` deb qidirma — yo'q
- Foydalanuvchi qaysi tenantda ekanligini bilish uchun `user_assignments` ga qara
- Joriy kontekst — JWT'dan `active_tenant_id`

### 3.2 Bemor — tenant-scoped, USER-scoped emas

Bitta jismoniy bemor Klinika A da va Klinika B da bo'lsa — **ikkita alohida bemor yozuvi**. Hech qachon ulanmaydi.

- `patients.tenant_id` har row da
- Hech qachon "bemorni boshqa klinikaga ulash" funksiyasi qo'shilmaydi
- Bir doktor ikki klinikada ishlasa — har klinikada alohida bemor ro'yxatini ko'radi

### 3.3 Permission-based RBAC

- **Permissions** (kod misoli: `patient.view`, `cashier.refund`) — **platform tomonidan belgilanadi**. Hech qachon tenant tomonidan qo'shilmaydi.
- **Roles** — **tenant tomonidan yaratiladi/tahrirlanadi**, mavjud permissions'lardan yig'iladi.
- Yangi tenant uchun **system role templates** seed qilinadi: `Tenant Admin`, `Branch Manager`, `Doctor`, `Doctor + Assistant`, `Nurse`, `Receptionist`, `Accountant`, `Technician`.
- **Tenant Owner — implicit superuser**. Kodda hardcoded check (`user.id === tenant.owner_user_id`). `role_permissions` jadvalida saqlanmaydi.

**Yangi endpoint yozganda:**
```ts
app.delete('/patients/:id',
  requirePermission('patient.delete'),
  async (c) => { ... }
);
```

Yangi permission code kerak bo'lsa — `permissions` katalogiga qo'sh va seed migration yangila. Hech qachon code ichida hardcode qilma.

### 3.4 Multi-tenant izolyatsiya — RLS-only + CI lint (RFC-0009)

**Himoya modeli:**

1. **Postgres RLS (yagona runtime qatlam)** — har tenant-scoped jadvalda `FORCE ROW LEVEL SECURITY` yoqilgan; policy `WHERE tenant_id = current_setting('app.current_tenant_id')`. Hono middleware har auth'langan request da **transaction ochib** `SET LOCAL app.current_tenant_id = '...'` chaqiradi. Service/repository `db` ni `getDb(c)` (`apps/api/src/db/scoped.ts`) orqali oladi — transaction-bound, hech qachon to'g'ridan import qilmaydi. **Query'da explicit `WHERE tenant_id` YOZILMAYDI** — RLS filtrlaydi.

2. **`check-rls-coverage` CI lint (kompilyatsiya-vaqti kafolat)** — har tenant-scoped jadval `FORCE RLS`'ga ega ekanini majburlaydi. Bu — qo'lda per-query `tenantScopedQuery` helper o'rniga (helper **ishlatilmaydi**, bekor qilindi).

**Hech qachon RLS ni o'tib ketma.** Agar query qila olmasang, RLS o'rnatilganmi yoki yo'qmi, tekshir. Cross-tenant query qilish uchun maxsus admin tool kerak bo'lsa — alohida service account yarat.

### 3.5 Factory funksiyalar DI

**NestJS dekoratorlari yoki DI konteyner YO'Q.** Hammasi factory funksiyalar:

```ts
// modules/patients/patients.service.ts
import type { Database } from '@/db';
import type { Logger } from '@/lib/logger';

export const createPatientService = (deps: { db: Database; logger: Logger }) => {
  const findById = async (tenantId: string, patientId: string) => {
    return deps.db.query.patients.findFirst({
      where: (p, { and, eq }) => and(eq(p.tenantId, tenantId), eq(p.id, patientId)),
    });
  };

  const create = async (tenantId: string, data: CreatePatientDto) => {
    return deps.db.insert(patients).values({ ...data, tenantId }).returning();
  };

  return { findById, create };
};

// modules/patients/patients.routes.ts
import { createPatientService } from './patients.service';

export const patientsRoutes = (deps: ServiceDeps) => {
  const app = new Hono();
  const service = createPatientService(deps);

  app.get('/:id', requirePermission('patient.view'), async (c) => {
    const tenantId = c.get('activeTenantId');
    const result = await service.findById(tenantId, c.req.param('id'));
    return c.json(result);
  });

  return app;
};
```

### 3.6 OpenAPI — single source of truth

```
Zod schemalar → @hono/zod-openapi → OpenAPI spec → packages/api-client (auto-generated)
```

- Backend route'ni `@hono/zod-openapi` orqali ro'yxatdan o'tkaz
- `bun run generate:openapi` — OpenAPI spec yaratadi
- `bun run generate:api-client` — `packages/api-client` da typed React hooks generate qiladi
- Frontend faqat `api-client` ni import qiladi — manual fetch yozma

### 3.7 Soliq scaffold pattern (Phase 2 da boshlanadi)

```ts
// packages/fiscal/src/types.ts
export interface FiscalProvider {
  createReceipt(payment: Payment): Promise<FiscalReceipt>;
  cancelReceipt(receiptId: string): Promise<void>;
}

// packages/fiscal/src/noop.ts (default — Phase 2)
export const createNoOpFiscalProvider = (): FiscalProvider => ({
  createReceipt: async (payment) => ({
    id: crypto.randomUUID(),
    fiscalId: null,  // soliqqa yuborilmagan
    status: 'pending',
    payment,
  }),
  cancelReceipt: async () => {},
});

// packages/fiscal/src/soliq.ts (real — Phase 3)
export const createSoliqFiscalProvider = (config: SoliqConfig): FiscalProvider => { ... };
```

Cashier service shu interface ga bog'liq, implementation almashganda business kod o'zgarmaydi.

### 3.8 Notification kanal abstraksiyasi

```ts
interface NotificationChannel {
  send(user: User, message: NotificationMessage): Promise<NotificationResult>;
}
```

- `createEskizChannel` (SMS) + `createTelegramChannel` — ikkalasi ham **qurilgan**
- ⚠️ **Kredensiallar per-tenant** (Qaror #38): `tenant_settings`da AES-256-GCM shifrlangan, Sozlamalar→Integratsiyalardan boshqariladi. Global `env` kredensial YO'Q — sozlanmagan tenant uchun **NoOp** (jimgina vendor hisobidan yuborilmaydi)
- Prioritet: Telegram `chat_id` > Eskiz SMS > NoOp (dublikatsiyasiz)

### 3.9 i18n — barcha string `t()` orqali

- Hech qachon UI da hardcoded matn yozma
- Tarjima fayllari `packages/i18n` da: `uz.json`, `ru.json`
- Yangi matn qo'shganda — ikkala fayl ham yangilan
- DB ichidagi kontent (xizmat nomi, diagnoz nomi) — `name_uz`, `name_ru` ustunlar

### 3.10 Audit log

Har permission-protected mutation operatsiya `audit_log` ga yoziladi:
```
who (user_id), when, action, resource_type, resource_id, before (JSON), after (JSON), tenant_id, branch_id, ip, user_agent
```

Sensitive read (masalan, `medical_record.view`) ham yoziladi (lekin tarkibi yoziladi emas, faqat ko'rilgani).

---

## 4. Loyiha strukturasi

```
dental-service/
├── apps/
│   ├── api/               # Bun + Hono backend
│   ├── web/                # Vite + React + Mantine (browser)
│   ├── desktop/            # Electron (web ni wrap qiladi)
│   │                       # (⚠️ `telegram-bot/` app YO'Q — 2026-07-10 da o'chirildi;
│   │                       #  Telegraf endi apps/api ichida in-process, per-tenant)
│   ├── supervisor-api/     # Bun + Hono — markaziy litsenziya-boshqaruv backend
│   │                       # (@supervisor/*, dental-service'dan alohida mahsulot,
│   │                       #  lekin bitta monorepo; 2026-07-02 qarori)
│   └── supervisor-admin/   # Vite + React + Mantine — Supervisor admin paneli (@supervisor/*)
├── packages/
│   ├── ui/                # Custom dental React komponentlar
│   ├── core/              # Shared types, Zod schemalar (birinchi prod deploy'da supervisor-public-key.ts shu yerga qo'shiladi)
│   ├── db-schema/         # Drizzle schemalar
│   ├── api-client/        # OpenAPI'dan auto-generated client
│   ├── i18n/              # uz/ru tarjimalar
│   ├── fiscal/            # Soliq scaffold (Phase 2+)
│   └── notifications/     # SMS/Telegram channel abstractions
├── infra/                 # Docker Compose, Caddyfile (dental-service per-klinika deploy)
│   └── supervisor/        # Supervisor'ning PROD orkestratsiyasi — bitta markaziy VPS,
│                           # klinika deploy'iga HECH QACHON qo'shilmaydi
├── docs/                  # Texnik dokumentatsiya
├── .github/workflows/     # CI/CD
├── turbo.json
├── bun.lock
├── package.json
├── tsconfig.json
├── CONCEPT.md
└── CLAUDE.md              # Bu fayl
```

**Backend feature folder pattern (`apps/api/src/modules/<feature>/`) — 6 fayl qatlamli (RFC-0009):**
```
<feature>/
├── <feature>.routes.ts       # HTTP: OpenAPIHono createRoute + middleware + ok/fail
├── <feature>.service.ts      # Biznes mantiq: factory(deps); repository+mapper orkestratsiya; audit
├── <feature>.repository.ts   # Ma'lumotga kirish: Drizzle, getDb(c) (RLS-bound), biznes mantiqsiz
├── <feature>.schema.ts       # Zod DTO (request/response) — zod-openapi OpenAPI manbasi
├── <feature>.mapper.ts       # Transformatsiya: DB row ↔ DTO (PII mask, javob shakli)
└── index.ts                  # Public eksport (routes factory)
```
> Qatlam: `routes → service → repository`; `mapper` sof transformatsiya. Trivial CRUD'da repository/mapper yengil. Mavjud 4-fayl modullar bosqichma-bosqich konvergatsiya qiladi (zod-openapi migratsiyasi bilan, CLI-92). Tafsilot: [`docs/rfcs/0009-backend-module-architecture.md`](./docs/rfcs/0009-backend-module-architecture.md).

---

## 5. Conventions

### Naming
- **DB columns:** `snake_case` (Drizzle camelCase ↔ snake_case avtomatik)
- **TypeScript:** `camelCase` o'zgaruvchilar, `PascalCase` types/components
- **Files:** `kebab-case` (`patient-service.ts`)
- **Permissions:** `resource.action` (`patient.view`, `cashier.refund`)
- **Folders:** `kebab-case` (`treatment-plans`)

### Imports
- Path alias: `@/` → `apps/api/src/` (api ichida), `@dental/...` → packages
- Workspace dependencies: `"@dental/core": "workspace:*"` package.json'da
- External > workspace > relative ortaltibida import

### Database
- Har tenant-scoped jadval `tenant_id UUID NOT NULL` boshlanadi
- Har tenant-scoped jadvalda RLS yoqilgan
- Indexes har `tenant_id` ustunida
- Migrations: `drizzle-kit generate` → review → commit
- Hech qachon RAW SQL ishlatma agar Drizzle qila olsa
- Soft delete: `deleted_at TIMESTAMPTZ NULL` (deletion needed bo'lganda)

### API
- REST style: `GET /patients`, `POST /patients`, `GET /patients/:id`, `PATCH /patients/:id`, `DELETE /patients/:id`
- Pagination: `?page=1&pageSize=20`
- Filter: `?status=active&doctorId=...`
- Response: `{ data: ..., meta: { page, pageSize, total } }`
- Errors: `{ error: { code, message, details? } }` + HTTP status

### Frontend (feature-folder qatlamli — RFC-0010)
- **Feature struktura** `apps/web/src/features/<feature>/`: `index` · `<f>.routes.tsx` (route registry `AppRoute[]`) · `<f>.api.ts` (Query hooks) · `<f>.keys.ts` (query-key factory) · `<f>.schema.ts` (Zod form) · `<f>.mappers.ts` (DTO↔view-model, MAJBURIY) · `<f>.types.ts` · `components/` · `pages/` (IXTIYORIY — faqat real logikali sahifa: auth, profile)
- **Qatlam:** `components → api.ts (hooks) → generated api-client`. Komponent api-client'ni bevosita chaqirmaydi.
- **Routing (2026-06-14):** alohida `pages/` papkasi **YO'Q**. Har feature `<f>.routes.tsx` da `AppRoute[]` (`{path, perm?, element}`, tip `@/shell`) eksport qiladi; `app/routes.tsx` `publicRoutes`/`protectedRoutes` ga yig'adi; `App.tsx` map qiladi. Yupqa wrapper'lar o'chirildi — registry to'g'ridan Screen'ni ishlatadi (`element: <CalendarScreen/>`). `perm` bo'lsa `RequirePermission` o'raydi. RFC-0010 §1/§6.
- **Shared:** `packages/ui` (dizayn-tizim primitivlari) → `apps/web/src/components` (ilova-shared) → feature `components/`
- Server state — TanStack Query (faqat feature hooks orqali); query-key `[feature, scope, params]`
- **Mutation xato feedback (CLI-165):** global `MutationCache.onError` (`lib/query-client.ts`) defaultda red toast (`@mantine/notifications`, `i18n.t('common.error')`). Per-mutation `onError` bor bo'lsa default jim — qo'shimcha toast yozma; faqat maxsus xulq kerak bo'lsa o'z `onError`'ingni ber.
- **Pul formatlash (CLI-166):** `lib/format.ts` — `formatCurrency(amount, t)` (yaxlitlash + `t('common.currency')` suffix) yoki `formatNumber(amount)` (suffixsiz). Hech qachon inline `Intl.NumberFormat` yoki hardcoded `so'm`/`сум`. Sanoq (count) ustunlari uchun `formatNumber`.
- Client state — Zustand (global `stores/`: auth, ui/shell); server data dublirlanmaydi
- Forms — `@mantine/form` + **`zod4Resolver`** (`mantine-form-zod-resolver`). ⚠️ Loyiha **Zod 4** — plain `zodResolver` `error.errors`ni (v3) o'qib invalid submit'da CRASH qiladi; doim `zod4Resolver` (`.issues`) ishlat (Qaror #12).
- API tiplari — **generated `packages/api-client`** (OpenAPI, qo'lda emas; RFC-0002 §4)
- Hech qachon `fetch()` to'g'ridan-to'g'ri — generated `api-client` orqali
- Tafsilot: [`docs/rfcs/0010-frontend-feature-architecture.md`](./docs/rfcs/0010-frontend-feature-architecture.md)

### Testing
- Unit: `*.test.ts` har feature folder ichida
- Integration: `tests/integration/` — real DB (test container)
- E2E: Playwright — Phase 3 da

---

## 6. Common commands

> Loyiha hozir bo'sh — bu komandalar Phase 1 boshlanganda actual bo'ladi

```bash
# O'rnatish
bun install

# Development (barcha apps + watch mode)
turbo dev

# Faqat backend
bun --filter @dental/api dev

# Migrations
bun --filter @dental/api drizzle:generate   # Yangi migration
bun --filter @dental/api drizzle:migrate    # Apply

# OpenAPI client generate
bun run generate:openapi
bun run generate:api-client

# Tests
turbo test
turbo test --filter @dental/api

# Build
turbo build

# Docker (local dev infra)
docker compose -f infra/docker-compose.yml up -d  # Postgres, Redis
docker compose -f infra/docker-compose.yml down
```

---

## 7. ⛔ Don't (umumiy xato qilishlardan)

⚠️ **JWT staleness:** Permission o'zgarishlari INSTANT EMAS. Maksimum 15 daqiqalik kechikish (JWT access expiry). Real-time revocation kerak bo'lsa — Redis denylist (M4+ qaror).

- ❌ **Hech qachon `users.tenant_id` izlama** — yo'q. Foydalanuvchi platform darajasida. `user_assignments` orqali tenantga bog'lanadi.
- ❌ **Bemorni tenantlar orasida ulamaslik** — `patient.tenant_id` qattiq scoping.
- ❌ **Drizzle middleware'ni o'tib ketma** — har query tenant_id bilan bo'lishi shart.
- ❌ **RLS ni o'chirma** — DB darajasidagi himoya kerakli.
- ❌ **Yangi permission code'ni hardcode qilma** — `permissions` katalogiga qo'sh.
- ❌ **NestJS dekorator yoki DI konteyner** — factory funksiyalar.
- ❌ **MUI / Chakra / Ant Design** — Mantine v7+.
- ❌ **Prisma** — Drizzle.
- ❌ **Next.js (App Router yoki Pages)** — Vite + React Router.
- ❌ **`fetch()` to'g'ridan-to'g'ri frontend da** — `api-client` orqali.
- ❌ **UI da hardcoded uz/ru matn** — har doim `t('keyword')`.
- ❌ **Decorator (`@Controller`, `@Inject`)** — Hono native.
- ❌ **Soliq integratsiyasini Phase 1 da real qilma** — `NoOpFiscalProvider` ishlat.
- ❌ **Patientlar uchun cross-tenant search** — yo'q va bo'lmaydi.

---

## 8. Phasing — qisqa esdalik

> ⚠️ **ESKIRGAN (2026-06-09 redesign).** Quyidagi Phase 1/M1–M7 — eski reja. M1–M5 qurildi, keyin redesign boshlandi. **Joriy reja: R0–R5 milestone'lar** (Obsidian `05-Redesign.md` + Linear). Bu bo'lim tarixiy esdalik sifatida qoldirilgan.

> **Revised:** Phase 1+2 birlashtirildi (real mijoz to'liq dental dasturni xohlagani sababli). Eski Phase 3 endi Phase 2.

**Phase 1 (v1 launch) — ~9-13 oy:** To'liq dental dasturi. ERP modullar + barcha klinik funksiyalar (odontogram FDI, davolash rejasi, vizit yozuvi, ICD-10, reseptlar, konsent, rasm, lab orders) + Desktop (Electron) + Soliq scaffold + Telegram bot + custom role builder UI + audit log UI + 1C export.

**Phase 2 — ~2-3 oy:** Performance + edge cases + onboarding + Soliq real integratsiya + Click/Payme (kerak bo'lsa) + ikkinchi beta to'lqin.

### Ichki milestone'lar (Phase 1 davomida)

| Milestone | Vaqt | Tarkib |
|---|---|---|
| M1 | ~10 hafta | Infratuzilma + auth + RBAC + workspace switcher |
| M2 | ~10 hafta | Bemor + xodim + audit log core |
| M3 | ~10 hafta | Yozilish + navbat + SMS + xizmatlar + kassa (sodda) |
| M4 | ~10 hafta | Klinik core: odontogram + davolash rejasi + vizit yozuvi + ICD-10 |
| M5 | ~8 hafta | Reseptlar + konsent + rasm + lab orders |
| M6 | ~10 hafta | Desktop + Soliq scaffold + Telegram bot |
| M7 | ~8 hafta | Role builder UI + audit log UI + 1C export + advanced reports + launch |

Har milestone oxirida — ichki demo + mijozga progress ko'rsatish (motivatsiya va feedback uchun).

To'liq tafsilot: `~/Документы/Obsidian Vault/Projects/dental-service/03-Phase-1.md`.

---

## 9. Jamoa

- **Solo developer** (foydalanuvchi) + **Claude Code** (AI assistant)
- Har qadamda inson sifat nazorati
- AI tezligi boilerplate / schema / komponent scaffolding da
- Decision-making, integration testing, deployment — inson

---

## 10. Memory pointers (Obsidian)

Loyihaga oid jonli hujjatlar:
- `~/Документы/Obsidian Vault/Projects/dental-service/00-Index.md` — index
- `~/Документы/Obsidian Vault/Projects/dental-service/01-Qarorlar.md` — barcha 9 ta qaror tarixi
- `~/Документы/Obsidian Vault/Projects/dental-service/02-Savollar.md` — ochiq savollar, backlog

Yangi qaror qabul qilinganda — `01-Qarorlar.md` ga qo'shing va shu fayl (CLAUDE.md) ham yangilang.

<!-- startups-hub -->
Задачи, документы и решения проекта — в Startups Hub (ws=startups-hub, p=dental-service), MCP-сервер startups-hub. Если в чате уже есть «Состояние проекта», вызывай get_brief только за подробностями. Иначе начни с get_brief. Коммит по задаче — с трейлером `Task: <id>`.
Запись в хаб: работа — add_task, выбор и отказ от варианта — add_decision, замечание на потом — notes.md, возможность — add_feature, видение и требования — документ в files/. Новая идея, решение или требование по проекту из разговора — предложи «Записать в хаб?» и после согласия запиши. После правок хаба вызывай list_problems.
Просьба сделать работу — сам найди или создай задачу хаба. План — в задачу хаба, не в docs/; UI — сначала доска в Studio. Ответ коротко; код без комментариев, пояснение — ссылкой на решение или задачу хаба; тесты — только по просьбе. Порядок — skill startups-hub-project.
<!-- /startups-hub -->
