pass

providers used: ['gemini', 'groq']; 88s
manuals: Wilo-Vertical-Turbine-IOM.pdf (55 pages)

### [en] The motor is overheating and the bearings are noisy. What should I check?
result: ok
provider: gemini
answer: The motor overheating and noisy bearings indicate bearing damage, which can be caused by improper lubrication (p. 51). Always lockout power before performing maintenance (p. 5). Check driver lubricant and ensure it is clean and used in the proper amount (p. 38, 51).
steps:
  1. Always lockout power to the driver before performing maintenance (p. 5).
  2. Check driver lubricant and follow directions from manufacturer (p. 38).
  3. Be sure the lubricant is clean and the proper amount of lubricant is used (p. 51).
  4. Inspect for abnormal bearing temperature rise or discoloration indicating bearing damage due to improper lubrication (p. 51).
citations: Wilo-Vertical-Turbine-IOM.pdf p.5, Wilo-Vertical-Turbine-IOM.pdf p.38, Wilo-Vertical-Turbine-IOM.pdf p.51
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: This machine is at risk because vibration is up 40% compared with its 24-hour average and there have been 3 error4 events in the last 48 hours.
suggested_work_order: True

### [en] Why is there excessive vibration and how do I fix it?
result: ok
provider: gemini
answer: Excessive vibration can be caused by bearing damage from electrical arcing (p. 51), improper lubrication (p. 51), contamination (p. 49), false brinelling (p. 50), or impeller rubbing (p. 49).
steps:
  1. Switch off and isolate power to perform lockout/tagout before working on the machine.
  2. Check all wiring, insulation, and rotor windings to ensure they are sound and connections are properly made (p. 51).
  3. Ensure the lubricant is clean and proper amounts are used, and verify constant level oiler operation (p. 51).
  4. Inspect bearings for contamination, scoring, pitting, scratching, or rusting (p. 49).
  5. Check outboard bearing assembly for axial end play if impeller rubbing is suspected (p. 49).
citations: Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.50, Wilo-Vertical-Turbine-IOM.pdf p.49
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: This machine is at high risk because vibration is up 40% compared with its 24-hour average and error4 has occurred 3 times in the last 48 hours, pointing to a potential component failure on comp2.
suggested_work_order: True

### [roman_ur] motor bohat garam ho rahi hai aur awaaz aa rahi hai
result: ok
provider: gemini
answer: Motor garam hone aur awaaz aane ki wajah bearing damage ho sakti hai, jo improper lubrication ki wajah se hoti hai (p. 51). Manual ke mutabiq, abnormal bearing temperature rise bearing damage ki nishani hai (p. 51).
steps:
  1. Lockout power to the driver: Power switch off aur isolate karein.
  2. Driver lubricant check karein aur manufacturer ki hidayat par amal karein (p. 38).
  3. Bearing temperature aur lubrication check karein ke lubricant clean ho aur proper amount mein ho (p. 51).
  4. Wiring, insulation, aur rotor windings check karein ke sab sound hain aur connections theek hain (p. 51).
citations: Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.38
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: Machine risk data ke mutabiq vibration 40% barh gayi hai aur pichle 48 ghanto mein 3 error4 events aaye hain, jِس se comp2 component failure ka khatra 82% hai.
suggested_work_order: True

### [roman_ur] bearing mein shor hai aur machine hil rahi hai, kya karun?
result: ok
provider: gemini
answer: Bearing mein shor aur machine ka hilna bearing damage ya improper lubrication ki alamat ho sakti hai (p. 51). Manual ke mutabiq lubricant ki safai aur miqdar check karein (p. 51).
steps:
  1. Lockout/tagout karein: machine ko switch off karke power isolate karein.
  2. Lubricant check karein ke woh clean hai aur proper amount mein hai ya nahi (p. 51).
  3. Bearing temperature rise aur grease ki condition check karein (p. 51).
  4. Wiring, insulation, aur rotor windings ko check karein ke connections theek hain (p. 51).
citations: Wilo-Vertical-Turbine-IOM.pdf p.51
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: Machine khatray mein hai kyunki iski vibration 24-ghantay ki average se 40% barh chuki hai aur pichlay 48 ghanton mein 3 dafa error4 events aa chuke hain.
suggested_work_order: True

### [ur] موٹر سے بہت شور آ رہا ہے
result: ok
provider: gemini
answer: موٹر سے شور آنے اور وائبریشن بڑھنے کی صورت میں حفاظتی تدابیر اختیار کریں اور سپننگ اور بیلنس چیک کریں۔ (p. 36, 39)
steps:
  1. سب سے پہلے پاور بند کریں اور لاک آؤٹ/ٹیگ آؤٹ (Lockout/Tagout) کریں۔ (p. 5)
  2. موٹر کو دستی طور پر گھما کر چیک کریں کہ آیا یہ آزادانہ طور پر گھومتی ہے اور بیلنس میں ہے۔ (p. 36)
  3. تمام وائرنگ، موصلیت اور روٹر وائنڈنگز کا معائنہ کریں کہ وہ درست حالت میں ہیں۔ (p. 51)
  4. لبریکنٹ اور بیئرنگ کی حالت چیک کریں تاکہ کسی نقصان یا زیادہ درجہ حرارت سے بچا جا سکے۔ (p. 51)
citations: Wilo-Vertical-Turbine-IOM.pdf p.36, Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.5
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: مشین کا رسک ریڈ ہے کیونکہ وائبریشن 24 گھنٹے کی اوسط سے 40% زیادہ ہے اور پچھلے 48 گھنٹوں میں 3 بار error4 کے واقعات رپورٹ ہوئے ہیں۔
suggested_work_order: True

### [ur] مشین بہت گرم ہو رہی ہے اور بیئرنگ خراب لگتی ہے
result: ok
provider: groq
answer: مشین زیادہ گرم ہو رہی ہے اور بیئرنگ خراب لگ رہی ہے۔ اس کا سبب ممکنہ طور پر بیئرنگ کی غلط ماؤنٹنگ یا عدم توازن ہے (p. 50) اور زیادہ وائبریشن خطرے کی علامت ہے (p. 4)۔ فوری طور پر مشین کو بند کریں اور بیئرنگ کی جانچ کریں۔ اگر بیئرنگ خراب ہو تو اسے درست طریقے سے نصب کرتے ہوئے تبدیل کریں۔
steps:
  1. پاور بند کریں اور لاک آؤٹ/ٹیگ آؤٹ کریں۔
  2. بیئرنگ کے درجہ حرارت اور شور کو دیکھیں۔
  3. ڈریائی شافٹ کی الائنمنٹ اور ماؤنٹنگ کی جانچ کریں۔
  4. بیئرنگ کو مناسب لُبرِکیشن کے ساتھ دوبارہ لُبریکٹ کریں یا خراب بیئرنگ کو تبدیل کریں۔
  5. تمام فِکسچرز کو صحیح طور پر بریکٹ اور سکیور کریں۔
  6. پاور بحال کریں اور مشین کو کم لوڈ پر چلائیں، وائبریشن کی نگرانی کریں۔
citations: Wilo-Vertical-Turbine-IOM.pdf p.50, Wilo-Vertical-Turbine-IOM.pdf p.4
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: وائبریشن 40٪ بڑھ گیا ہے اور پچھلے 48 گھنٹے میں 3 بار error4 ہوا ہے، اس لیے مشین خطرے میں ہے۔
suggested_work_order: True

### make_work_order_steps
result: ok
  1. Perform lockout/tagout: switch off the machine and isolate power.
  2. Inspect all wiring, insulation, and rotor windings to ensure they are sound and all connections are properly made.
  3. Verify bearing lubrication is clean, the correct amount is used, and look for abnormal temperature rise or discoloration indicating damage.
  4. Examine bearings for signs of electrical arcing such as pitting or cratering and install a shunt or slip‑ring if required.
  5. Clean the exposed shaft coupling and threads, thread the coupling halfway, and cover with a rag to keep foreign matter out.
citations: p.51, p.51, p.28
