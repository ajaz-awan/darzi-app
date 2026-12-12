"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type Lang = "ur" | "en";
export const LANG_KEY = "darzi-lang";

const ur = {
  "app.name": "نقش",
  "title.today": "آج کی ڈیلیوری", "title.new": "نیا آرڈر", "title.customers": "گاہک", "title.pending": "حساب",
  "nav.today": "آج", "nav.new": "نیا آرڈر", "nav.customers": "گاہک", "nav.pending": "حساب",
  "settings": "ترتیبات", "close": "بند کریں", "back": "رہنے دیں",
  "pending.total": "کل باقی رقم", "rs": "روپے",
  "banner.shop": "اپنی دکان کا نام لکھیں",
  "banner.backup": "ریکارڈ کا بیک اپ بنا لیں (ایک ہفتے سے زیادہ ہو گیا)",
  "stat.ready": "تیار", "stat.sewing": "سلائی جاری", "stat.late": "لیٹ",
  "k.owed": "کل ادھار (باقی رقم)", "k.owed.people": "{n} گاہکوں سے لینا ہے", "k.open": "باقی آرڈر", "k.suits": "سوٹ آئے", "k.orders": "{n} آرڈر",
  "k.earned": "پیسے ملے", "k.billed": "کل بل", "k.chart": "پچھلے 6 مہینے میں ملی رقم", "k.list": "ادھار کی فہرست", "k.prev": "پچھلا مہینہ", "k.next": "اگلا مہینہ", "k.cust.orders": "{n} آرڈر",
  "kl.locked": "حساب کا صفحہ لاک ہے", "kl.forgot": "PIN بھول گئے؟", "kl.forgot.cloud": "حساب کا PIN ہٹانے کے لیے اپنے اکاؤنٹ کا پاس ورڈ لکھیں", "kl.forgot.local": "کلاؤڈ اکاؤنٹ نہیں ہے۔ حساب کا PIN صرف اس فون کا سارا ریکارڈ مٹا کر ہٹ سکتا ہے (بیک اپ فائل سے واپس لا سکتے ہیں)۔",
  "kl.forgot.wipe": "ریکارڈ مٹا کر PIN ہٹائیں", "kl.forgot.ok": "PIN ہٹائیں", "kl.forgot.bad": "پاس ورڈ غلط ہے",
  "s.kpin.title": "حساب کا PIN (اختیاری)", "s.kpin.hint": "چاہیں تو لگائیں۔ حساب والا صفحہ کھولنے پر 4 ہندسوں کا PIN مانگا جائے گا۔ یہ ایپ کے PIN سے الگ ہے۔", "s.kpin.on": "حساب کا PIN لگا ہوا ہے۔",
  "list.title": "ڈیلیوری کی فہرست",
  "empty.orders": "ابھی کوئی آرڈر نہیں۔\nنیچے \"نیا آرڈر\" دبائیں۔",
  "pairs": "{n} جوڑے",
  "search.ph": "نام یا نمبر سے تلاش کریں", "search.aria": "تلاش",
  "empty.customers": "کوئی گاہک نہیں ملا۔",
  "due.amount": "باقی {n}", "clear": "حساب صاف",
  "empty.pending": "کوئی رقم باقی نہیں۔ الحمدللہ!",
  "remind.aria": "واٹس ایپ یاددہانی",
  "remind.msg": "السلام علیکم {name}، آپ کی {n} روپے رقم باقی ہے۔ شکریہ۔",
  "paid.btn": "رقم مل گئی",
  "cust.neworder": "اس کا نیا آرڈر",
  "toast.saved": "محفوظ ہو گیا", "toast.deleted": "آرڈر مٹ گیا", "toast.synced": "کلاؤڈ سنک ہو گیا",
  "toast.login": "پہلے لاگ ان کریں", "toast.syncfail": "سنک نہیں ہو سکا، انٹرنیٹ دیکھیں",
  "status.sewing": "سلائی جاری", "status.ready": "تیار", "status.late": "لیٹ", "status.delivered": "ڈیلیور ہو گیا",
  "due.today": "آج", "due.tomorrow": "کل", "due.in2": "پرسوں", "due.week": "ایک ہفتہ", "due.pick": "تاریخ چنیں", "due.late": "{n} دن سے لیٹ",
  "f.customer": "گاہک", "f.choose": "گاہک چنیں", "f.newcust": "+ نیا گاہک",
  "f.photo.aria": "گاہک کی تصویر", "f.photo": "تصویر", "f.name": "نام", "f.name.ph": "نام لکھیں", "f.phone": "فون نمبر",
  "f.meas": "ناپ (انچ)", "f.count": "کتنے جوڑے؟", "f.less": "کم", "f.more": "زیادہ",
  "f.voice.title": "ہدایات (آواز میں)", "f.rec.stop": "ریکارڈنگ بند کریں", "f.rec.start": "ہدایات ریکارڈ کریں",
  "f.rec.live": "بول رہے ہیں… بند کرنے کے لیے دبائیں", "f.rec.idle": "دبا کر بولیں", "f.rec.hint": "کپڑا، رنگ، بٹن، ڈیزائن",
  "f.voice.remove": "آواز ہٹائیں",
  "f.delivery": "ڈیلیوری کب؟", "f.date": "تاریخ",
  "f.amount": "رقم (روپے)", "f.total": "کل رقم", "f.advance": "ایڈوانس", "f.balance": "باقی", "f.save": "محفوظ کریں",
  "err.photo": "تصویر نہیں لگ سکی", "err.mic": "مائیک کی اجازت دیں", "err.name": "گاہک کا نام لکھیں",
  "m.length": "لمبائی", "m.chest": "چھاتی", "m.waist": "کمر", "m.shoulder": "کندھا", "m.sleeve": "بازو", "m.neck": "گلا", "m.shalwar": "شلوار", "m.paincha": "پائنچہ",
  "m.dec": "{x} کم کریں", "m.inc": "{x} زیادہ کریں",
  "o.call": "کال", "o.wa": "واٹس ایپ", "o.wa.msg": "السلام علیکم، آپ کا سوٹ تیار ہے۔",
  "o.editm": "ناپ بدلیں", "o.editm.title": "ناپ بدلیں (انچ)", "o.savem": "ناپ محفوظ کریں",
  "o.total": "کل", "o.paid": "ملے", "o.left": "باقی",
  "o.recv.ph": "اتنی رقم ملی", "o.recv.aria": "ملی ہوئی رقم", "o.add": "جمع", "o.full": "پوری رقم مل گئی",
  "o.delete": "آرڈر مٹائیں", "o.confirm": "یہ آرڈر مٹا دیں؟",
  "s.shop.title": "دکان یا مالک کا نام", "s.shop.hint": "یہ نام ایپ کے اوپر دکھائی دے گا۔",
  "s.shop.ph": "مثلاً علی ٹیلرز", "s.shop.aria": "دکان کا نام", "s.save": "محفوظ", "s.shop.saved": "نام محفوظ ہو گیا",
  "s.lang": "زبان",
  "s.cloud": "کلاؤڈ بیک اپ (خودکار)", "s.last": "آخری سنک: {t}", "s.notsynced": "ابھی سنک نہیں ہوا",
  "s.sync": "ابھی سنک کریں", "s.syncing": "سنک ہو رہا ہے…", "s.logout": "لاگ آؤٹ",
  "s.cloud.hint": "ایک بار لاگ ان کریں۔ اس کے بعد ہر تبدیلی انٹرنیٹ ملتے ہی خود محفوظ ہو جائے گی اور فون بدلنے پر سب واپس آ جائے گا۔",
  "s.email": "ای میل", "s.password": "پاس ورڈ", "s.login": "لاگ ان", "s.signup": "نیا اکاؤنٹ بنائیں",
  "s.err.cred": "ای میل اور 6 حرف کا پاس ورڈ لکھیں", "s.confirm.mail": "ای میل پر آیا لنک کھولیں، پھر لاگ ان کریں", "s.err.login": "لاگ ان نہیں ہو سکا",
  "s.file": "فائل بیک اپ", "s.file.hint": "سارا ریکارڈ (تصویریں اور آوازیں بھی) ایک فائل میں محفوظ ہو جاتا ہے۔ اسے واٹس ایپ یا گوگل ڈرائیو پر بھیج دیں۔",
  "s.backup": "بیک اپ بنائیں", "s.restore": "بیک اپ سے بحال کریں",
  "s.backup.ok": "بیک اپ بن گیا", "s.backup.fail": "بیک اپ نہیں بن سکا", "s.restored": "{n} آرڈر بحال ہو گئے", "s.badfile": "یہ بیک اپ فائل درست نہیں", "s.share.title": "درزی بیک اپ",
  "lock.title": "PIN لکھیں", "lock.wrong": "غلط PIN", "lock.wait": "{n} سیکنڈ بعد کوشش کریں", "lock.forgot": "PIN بھول گئے؟",
  "lock.forgot.warn": "اس فون کا سارا ریکارڈ مٹ جائے گا اور کلاؤڈ سے لاگ آؤٹ ہو جائے گا۔ اگر پہلے سنک ہو چکا ہے تو دوبارہ لاگ ان کرنے پر واپس آ جائے گا۔ جاری رکھیں؟",
  "lock.forgot.yes": "ہاں، مٹا دیں", "pin.del": "مٹائیں",
  "s.pin.title": "ایپ کا PIN لاک (اختیاری)", "s.pin.hint": "ایپ کھولتے وقت 4 ہندسوں کا PIN مانگا جائے گا۔", "s.pin.on": "PIN لگا ہوا ہے۔",
  "s.pin.set": "PIN لگائیں", "s.pin.change": "PIN بدلیں", "s.pin.remove": "PIN ہٹائیں",
  "pin.cur": "موجودہ PIN لکھیں", "pin.new": "نیا PIN لکھیں", "pin.again": "PIN دوبارہ لکھیں", "pin.mismatch": "PIN میل نہیں کھایا، دوبارہ لکھیں",
  "pin.done": "PIN لگ گیا", "pin.removed": "PIN ہٹ گیا", "pin.nocrypto": "اس براؤزر میں PIN نہیں لگ سکتا",
  "s.out.ask": "لاگ آؤٹ کیسے کریں؟", "s.out.keep": "لاگ آؤٹ، ریکارڈ فون پر رہے", "s.out.erase": "لاگ آؤٹ اور اس فون سے ریکارڈ مٹائیں",
  "s.out.hint": "ریکارڈ مٹانے سے پہلے آخری بار سنک ہوتا ہے، اور وہ کلاؤڈ میں محفوظ رہتا ہے۔", "s.out.fail": "سنک نہیں ہو سکا، ریکارڈ نہیں مٹایا گیا",
  "s.err.otheracc": "اس فون کا ریکارڈ کسی اور اکاؤنٹ کا ہے۔ پہلے اس اکاؤنٹ سے لاگ آؤٹ کر کے ریکارڈ مٹائیں۔",
  "s.err.pw8": "پاس ورڈ کم از کم 8 حروف کا رکھیں", "s.pw.hint": "نیا اکاؤنٹ بنانے کے لیے پاس ورڈ کم از کم 8 حروف کا ہو۔",
  "mic.aria": "آواز سے لکھیں", "mic.stop": "رکیں", "mic.net": "آواز سے لکھنے کے لیے انٹرنیٹ چاہیے", "mic.none": "کچھ سنائی نہیں دیا، دوبارہ بولیں",
  "mic.consent": "آواز سے لکھنے کے لیے آپ کی بولی ہوئی آواز انٹرنیٹ پر آپ کے براؤزر کی آواز پہچاننے والی سروس (مثلاً گوگل) کو بھیجی جاتی ہے۔ کیا آپ اجازت دیتے ہیں؟ ترتیبات میں اسے کبھی بھی بند کر سکتے ہیں۔",
  "s.dict.title": "آواز سے لکھنا", "s.dict.hint": "بولی ہوئی آواز انٹرنیٹ پر براؤزر کی سروس (مثلاً گوگل) کو جاتی ہے۔ بند کریں گے تو مائیک کے بٹن نہیں آئیں گے۔ آرڈر کی آواز والا نوٹ اس سے الگ ہے اور فون پر ہی رہتا ہے۔", "s.dict.on": "چالو", "s.dict.off": "بند",
  "s.bpw.warn": "بیک اپ فائل میں سب گاہکوں کے نام، نمبر اور آرڈر ہوتے ہیں۔ پاس ورڈ کے بغیر یہ فائل جس کے پاس جائے وہ کھول سکتا ہے۔ پھر بھی بغیر پاس ورڈ بنائیں؟",
  "s.pin.note": "یہ صرف ایپ کا لاک ہے۔ فون کا اپنا اسکرین لاک بھی ضرور لگائیں، تاکہ فون کھو جائے تو ڈیٹا محفوظ رہے۔",
  "s.forgot": "پاس ورڈ بھول گئے؟", "s.reset.sent": "ای میل بھیج دی گئی ہے۔ اس میں دیے لنک کو دبائیں۔", "s.reset.fail": "ای میل نہیں بھیجی جا سکی، بعد میں کوشش کریں",
  "s.pw.new": "نیا پاس ورڈ", "s.pw.new.hint": "نیا پاس ورڈ لکھیں (کم از کم 8 حروف)۔ اس کے بعد اسی ای میل اور نئے پاس ورڈ سے کسی بھی فون پر لاگ ان ہو سکتا ہے۔",
  "s.pw.changed": "پاس ورڈ بدل گیا", "s.pw.fail": "پاس ورڈ نہیں بدل سکا، دوبارہ کوشش کریں",
  "s.bpw": "بیک اپ فائل کا پاس ورڈ (اختیاری)", "s.bpw.hint": "لکھیں گے تو فائل اسی پاس ورڈ سے لاک ہو گی، اور بحال کرتے وقت بھی یہی لکھنا ہو گا۔ پاس ورڈ بھول گئے تو فائل نہیں کھلے گی۔",
  "s.bpw.short": "فائل کا پاس ورڈ کم از کم 6 حروف کا ہو", "s.bpw.need": "یہ فائل لاک ہے، اوپر اس کا پاس ورڈ لکھیں", "s.bpw.wrong": "فائل کا پاس ورڈ غلط ہے",
  "s.err.weak": "یہ پاس ورڈ بہت آسان ہے، کوئی مشکل پاس ورڈ رکھیں", "s.reset.wait": "ایک منٹ بعد دوبارہ کوشش کریں",
  "s.del.title": "حال ہی میں مٹائے ہوئے آرڈر", "s.del.hint": "یہ 30 دن بعد ہمیشہ کے لیے مٹ جاتے ہیں۔ یہاں سے واپس لا سکتے ہیں۔", "s.del.none": "کوئی مٹایا ہوا آرڈر نہیں", "s.del.restore": "واپس لائیں", "s.del.restored": "آرڈر واپس آ گیا",
} as const;

export type Key = keyof typeof ur;

const en: Record<Key, string> = {
  "app.name": "NAQSH",
  "title.today": "Today's Deliveries", "title.new": "New Order", "title.customers": "Customers", "title.pending": "Accounts",
  "nav.today": "Today", "nav.new": "New order", "nav.customers": "Customers", "nav.pending": "Accounts",
  "settings": "Settings", "close": "Close", "back": "Cancel",
  "pending.total": "Total pending", "rs": "Rs",
  "banner.shop": "Add your shop name",
  "banner.backup": "Make a backup of your records (more than a week old)",
  "stat.ready": "Ready", "stat.sewing": "Sewing", "stat.late": "Late",
  "k.owed": "Total owed (pending money)", "k.owed.people": "from {n} customers", "k.open": "Open orders", "k.suits": "Suits taken", "k.orders": "{n} order(s)",
  "k.earned": "Money received", "k.billed": "Total billed", "k.chart": "Money received, last 6 months", "k.list": "Who owes", "k.prev": "Previous month", "k.next": "Next month", "k.cust.orders": "{n} order(s)",
  "kl.locked": "The accounts page is locked", "kl.forgot": "Forgot PIN?", "kl.forgot.cloud": "To remove the accounts PIN, type your account password", "kl.forgot.local": "There is no cloud account. The accounts PIN can only be removed by erasing all records on this phone (you can bring them back from a backup file).",
  "kl.forgot.wipe": "Erase records and remove PIN", "kl.forgot.ok": "Remove PIN", "kl.forgot.bad": "Wrong password",
  "s.kpin.title": "Accounts PIN (optional)", "s.kpin.hint": "Turn it on if you like. A 4-digit PIN is asked when the accounts page is opened. It is separate from the app PIN.", "s.kpin.on": "Accounts PIN is on.",
  "list.title": "Delivery list",
  "empty.orders": "No orders yet.\nTap \"New order\" below.",
  "pairs": "{n} suit(s)",
  "search.ph": "Search by name or number", "search.aria": "Search",
  "empty.customers": "No customers found.",
  "due.amount": "Due {n}", "clear": "All clear",
  "empty.pending": "Nothing pending. All paid!",
  "remind.aria": "WhatsApp reminder",
  "remind.msg": "Hello {name}, Rs {n} is still pending. Thank you.",
  "paid.btn": "Payment received",
  "cust.neworder": "New order for this customer",
  "toast.saved": "Saved", "toast.deleted": "Order deleted", "toast.synced": "Cloud synced",
  "toast.login": "Please log in first", "toast.syncfail": "Sync failed, check internet",
  "status.sewing": "Sewing", "status.ready": "Ready", "status.late": "Late", "status.delivered": "Delivered",
  "due.today": "Today", "due.tomorrow": "Tomorrow", "due.in2": "In 2 days", "due.week": "1 week", "due.pick": "Pick date", "due.late": "{n} days late",
  "f.customer": "Customer", "f.choose": "Choose customer", "f.newcust": "+ New customer",
  "f.photo.aria": "Customer photo", "f.photo": "Photo", "f.name": "Name", "f.name.ph": "Enter name", "f.phone": "Phone number",
  "f.meas": "Measurements (inches)", "f.count": "How many suits?", "f.less": "Less", "f.more": "More",
  "f.voice.title": "Instructions (voice)", "f.rec.stop": "Stop recording", "f.rec.start": "Record instructions",
  "f.rec.live": "Recording… tap to stop", "f.rec.idle": "Tap and speak", "f.rec.hint": "Cloth, colour, buttons, design",
  "f.voice.remove": "Remove voice",
  "f.delivery": "Delivery date", "f.date": "Date",
  "f.amount": "Amount (Rs)", "f.total": "Total", "f.advance": "Advance", "f.balance": "Balance", "f.save": "Save",
  "err.photo": "Couldn't add photo", "err.mic": "Please allow microphone access", "err.name": "Enter the customer's name",
  "m.length": "Length", "m.chest": "Chest", "m.waist": "Waist", "m.shoulder": "Shoulder", "m.sleeve": "Sleeve", "m.neck": "Neck", "m.shalwar": "Shalwar", "m.paincha": "Bottom",
  "m.dec": "Decrease {x}", "m.inc": "Increase {x}",
  "o.call": "Call", "o.wa": "WhatsApp", "o.wa.msg": "Hello, your suit is ready.",
  "o.editm": "Edit measurements", "o.editm.title": "Edit measurements (inches)", "o.savem": "Save measurements",
  "o.total": "Total", "o.paid": "Paid", "o.left": "Balance",
  "o.recv.ph": "Amount received", "o.recv.aria": "Amount received", "o.add": "Add", "o.full": "Full amount received",
  "o.delete": "Delete order", "o.confirm": "Delete this order?",
  "s.shop.title": "Shop or owner name", "s.shop.hint": "This name is shown at the top of the app.",
  "s.shop.ph": "e.g. Ali Tailors", "s.shop.aria": "Shop name", "s.save": "Save", "s.shop.saved": "Name saved",
  "s.lang": "Language",
  "s.cloud": "Cloud backup (automatic)", "s.last": "Last sync: {t}", "s.notsynced": "Not synced yet",
  "s.sync": "Sync now", "s.syncing": "Syncing…", "s.logout": "Log out",
  "s.cloud.hint": "Log in once. After that every change is saved automatically when you have internet, and everything comes back if you change phones.",
  "s.email": "Email", "s.password": "Password", "s.login": "Log in", "s.signup": "Create account",
  "s.err.cred": "Enter an email and a password of 6+ characters", "s.confirm.mail": "Open the link sent to your email, then log in", "s.err.login": "Login failed",
  "s.file": "File backup", "s.file.hint": "All records (including photos and voice notes) are saved in one file. Send it to WhatsApp or Google Drive.",
  "s.backup": "Create backup", "s.restore": "Restore from backup",
  "s.backup.ok": "Backup created", "s.backup.fail": "Backup failed", "s.restored": "{n} orders restored", "s.badfile": "This backup file is not valid", "s.share.title": "Darzi backup",
  "lock.title": "Enter PIN", "lock.wrong": "Wrong PIN", "lock.wait": "Try again in {n} seconds", "lock.forgot": "Forgot PIN?",
  "lock.forgot.warn": "All records on this phone will be erased and you will be logged out of the cloud. If they were synced before, logging in again brings them back. Continue?",
  "lock.forgot.yes": "Yes, erase", "pin.del": "Delete",
  "s.pin.title": "App PIN lock (optional)", "s.pin.hint": "A 4-digit PIN is asked when the app opens.", "s.pin.on": "PIN is on.",
  "s.pin.set": "Set PIN", "s.pin.change": "Change PIN", "s.pin.remove": "Remove PIN",
  "pin.cur": "Enter current PIN", "pin.new": "Enter new PIN", "pin.again": "Enter PIN again", "pin.mismatch": "PINs did not match, try again",
  "pin.done": "PIN set", "pin.removed": "PIN removed", "pin.nocrypto": "PIN is not supported in this browser",
  "s.out.ask": "How do you want to log out?", "s.out.keep": "Log out, keep records on this phone", "s.out.erase": "Log out and erase records from this phone",
  "s.out.hint": "Before erasing, one last sync runs and the records stay safe in the cloud.", "s.out.fail": "Could not sync, records were not erased",
  "s.err.otheracc": "The records on this phone belong to another account. Log out of that account and erase the records first.",
  "s.err.pw8": "Use a password of at least 8 characters", "s.pw.hint": "A new account needs a password of at least 8 characters.",
  "mic.aria": "Speak to type", "mic.stop": "Stop", "mic.net": "Voice typing needs internet", "mic.none": "Didn't hear anything, try again",
  "mic.consent": "To type by voice, what you say is sent over the internet to your browser's speech service (for example Google). Do you allow it? You can turn it off any time in Settings.",
  "s.dict.title": "Voice typing", "s.dict.hint": "What you say goes over the internet to the browser's speech service (for example Google). If you turn it off, the mic buttons disappear. Voice notes on orders are separate and stay on the phone.", "s.dict.on": "On", "s.dict.off": "Off",
  "s.bpw.warn": "The backup file holds every customer's name, number and orders. Without a password, anyone who gets the file can open it. Make the backup without a password anyway?",
  "s.pin.note": "This only locks the app. Also set your phone's own screen lock, so your data is safe if the phone is lost.",
  "s.forgot": "Forgot password?", "s.reset.sent": "Email sent. Tap the link in it.", "s.reset.fail": "Could not send the email, try again later",
  "s.pw.new": "New password", "s.pw.new.hint": "Enter a new password (at least 8 characters). Then you can log in on any phone with the same email and the new password.",
  "s.pw.changed": "Password changed", "s.pw.fail": "Could not change the password, try again",
  "s.bpw": "Backup file password (optional)", "s.bpw.hint": "If you type one, the file is locked with it and you must type the same password to restore. If you forget it the file cannot be opened.",
  "s.bpw.short": "File password must be at least 6 characters", "s.bpw.need": "This file is locked, type its password above", "s.bpw.wrong": "Wrong file password",
  "s.err.weak": "That password is too easy to guess, choose a harder one", "s.reset.wait": "Try again in a minute",
  "s.del.title": "Recently deleted orders", "s.del.hint": "They are removed for good after 30 days. You can bring them back from here.", "s.del.none": "No deleted orders", "s.del.restore": "Restore", "s.del.restored": "Order restored",
};

const dict: Record<Lang, Record<Key, string>> = { ur, en };

type Params = Record<string, string | number>;
interface Ctx {
  lang: Lang;
  dir: "rtl" | "ltr";
  locale: string;
  t: (k: Key, p?: Params) => string;
  setLang: (l: Lang) => void;
}
const I18n = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ur");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const l = localStorage.getItem(LANG_KEY);
      if (l === "en" || l === "ur") setLangState(l);
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(LANG_KEY, l); } catch {}
  }, []);
  const value = useMemo<Ctx>(
    () => ({
      lang,
      dir: lang === "ur" ? "rtl" : "ltr",
      locale: lang === "ur" ? "ur-PK-u-nu-latn" : "en-GB",
      t: (k, p) => {
        let s = dict[lang][k] ?? k;
        if (p) for (const [x, v] of Object.entries(p)) s = s.split(`{${x}}`).join(String(v));
        return s;
      },
      setLang,
    }),
    [lang, setLang],
  );

  if (!ready) return null;
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export function useI18n() {
  const c = useContext(I18n);
  if (!c) throw new Error("useI18n outside provider");
  return c;
}
