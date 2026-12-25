// 插圖：地圖圖案、棋子、海景
const K = '#3a070a',
  O = '#e0b43c',
  Rr = '#c9302b',
  Dr = '#8e1a1c',
  W = '#fff';
const IC = {
  屋: `<path d="M4 15 16 4l12 11Z" fill="#c9302b"/><path d="M6 14h20v16H6Z" fill="#ffe6ad"/><path d="M12 19h8v11h-8Z" fill="#8e1a1c"/><path d="m16 20 2.500 2.500L16 25l-2.500-2.500Z" fill="#e0b43c"/><path d="M9 18v8m14-8v8" stroke="#e0392f" stroke-width="2.500"/><path d="M2 16 16 3l14 13" fill="none" stroke="#8e1a1c" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>`,
  蛋糕: `<path d="M4 18h24v12H4Z" fill="#ffe0b0"/><path d="M4 18q0-5 5-5h14q5 0 5 5v3q-3 4-6 0-3 4-6 0-3 4-6 0-3 4-6 0Z" fill="#f08aa8"/><path d="M4 26h24" stroke="#d9925a" stroke-width="2"/><path d="M10 13V7m6 6V6m6 7V7" stroke="#3f7fa0" stroke-width="2.500"/><path d="M10 6q-2-2 0-5 2 3 0 5m6-1q-2-2 0-5 2 3 0 5m6 1q-2-2 0-5 2 3 0 5" fill="#f5a623"/>`,
  心: `<path d="M16 29C3 20 1 13 4 8c3-5 10-4 12 1 2-5 9-6 12-1 3 5 1 12-12 21Z" fill="#e0283f"/><path d="M7 10q2-3 5-2" fill="none" stroke="#ffb3bd" stroke-width="2.500" stroke-linecap="round"/>`,
  麻將: `<rect x="7" y="4" width="20" height="26" rx="3.500" fill="#17614a"/><rect x="5" y="2" width="20" height="26" rx="3.500" fill="#fffaf0" stroke="#d9c9ac"/><path d="M9 9h12v7H9Zm6-4v19" fill="none" stroke="#d7192f" stroke-width="2.600"/>`,
  煙花: `<path d="M16 18v12" stroke="#8a7f80" stroke-width="1.500" stroke-dasharray="2 2"/><path d="M21.0 14.0L27.0 14.0M19.5 17.5L23.8 21.8M16.0 19.0L16.0 25.0M12.5 17.5L8.2 21.8M11.0 14.0L5.0 14.0M12.5 10.5L8.2 6.2M16.0 9.0L16.0 3.0M19.5 10.5L23.8 6.2" stroke="#c9302b" stroke-width="2.600" stroke-linecap="round"/><path d="M21.5 16.3L24.3 17.4M18.3 19.5L19.4 22.3M13.7 19.5L12.6 22.3M10.5 16.3L7.7 17.4M10.5 11.7L7.7 10.6M13.7 8.5L12.6 5.7M18.3 8.5L19.4 5.7M21.5 11.7L24.3 10.6" stroke="#e0a01f" stroke-width="2.600" stroke-linecap="round"/><circle cx="16" cy="14" r="2.500" fill="#e0a01f"/>`,
  彩蛋: `<path d="M16 1c7 0 12 10 12 17a12 12 0 0 1-24 0C4 11 9 1 16 1Z" fill="#e0b43c"/><path d="M4.500 15q3-3 5.750 0t5.750 0 5.750 0 5.750 0l.5 5q-3 3-6 0t-6 0-6 0-6 0Z" fill="#c9302b"/><circle cx="16" cy="8" r="2" fill="#c9302b"/><circle cx="12" cy="25" r="1.500" fill="#c9302b"/><circle cx="20" cy="25" r="1.500" fill="#c9302b"/><path d="M10 9q1.500-4 4-5" fill="none" stroke="#fff3c4" stroke-width="1.800" stroke-linecap="round"/>`,
  巴士: `<rect x="3" y="5" width="26" height="21" rx="4" fill="#e0a01f"/><path d="M6 9h20v8H6Z" fill="#bfe3f2"/><path d="M13 9v8m7-8v8" stroke="#e0a01f" stroke-width="1.500"/><path d="M3 20h26" stroke="#fff" stroke-width="2"/><circle cx="9" cy="26" r="3.500" fill="#33272a"/><circle cx="23" cy="26" r="3.500" fill="#33272a"/>`,
  衫: `<path d="M11 4 2 10l4 8 4-2v13h12V16l4 2 4-8-9-6q-5 5-10 0Z" fill="#e0572f"/><path d="M11 4q5 5 10 0l-2-1q-3 3-6 0Z" fill="#fff3c9"/><path d="M10 20h12v3H10Z" fill="#ffd23f"/>`,
  雀: `<path d="M3 13 9 10q1-7 8-7 8 0 9 9 0 11-10 11-9 0-8-9Z" fill="#3aa0a8"/><path d="M14 14q9-3 12 2-3 7-11 5Z" fill="#1f6f78"/><path d="M24 17l7 8-9-3Z" fill="#1f6f78"/><circle cx="14" cy="9" r="1.800" fill="#33070f"/><path d="M3 13l6-3v5Z" fill="#f2a52c"/><path d="M15 23v5m4-5v5" stroke="#8a4a22" stroke-width="2"/><path d="M4 29h24" stroke="#8a4a22" stroke-width="3" stroke-linecap="round"/>`,
  燈塔: `<path d="M20 7 31 2v10Z" fill="#ffd95e"/><path d="M11 12h10l3 17H8Z" fill="#fff"/><path d="M10.300 16h11.400l.7 4H9.600Zm-1.400 8h14.200l.9 5H8Z" fill="#d7262b"/><path d="M12 6h8v6h-8Z" fill="#ffd23f"/><path d="M10 6q6-7 12 0Z" fill="#8e1a1c"/><path d="M9 11h14v2H9Z" fill="#33070f"/><path d="M4 29h24v2H4Z" fill="#3a7d44"/>`,
  廟: `<path d="M5 14h22v14H5Z" fill="#c9302b"/><path d="M1 14q5-1 7-6h16q2 5 7 6l-1 2H2Z" fill="#17614a"/><path d="M7 8q9-6 18 0Z" fill="#e0b43c"/><path d="M12 19q4-4 8 0v9h-8Z" fill="#33070f"/><path d="M7 18h3v10H7Zm15 0h3v10h-3Z" fill="#ffd23f"/><path d="M3 28h26v3H3Z" fill="#a89a8c"/>`,
  噴水: `<path d="M16 24V7M16 9Q9 2 6 14m10-5q7-7 10 5M16 13q-4-3-6 6m6-6q4-3 6 6" stroke="#3a9bd0" stroke-width="2.500" fill="none" stroke-linecap="round"/><path d="M2 21h28l-4 8H6Z" fill="#a89a8c"/><path d="M4 21h24l-1 3H5Z" fill="#7fd0f0"/>`,
  火鍋: `<path d="M10 9q-3-3 0-6m6 6q-3-3 0-6m6 6q-3-3 0-6" stroke="#a89a8c" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M3 14h26q0 11-9 11h-8q-9 0-9-11Z" fill="#5a5560"/><path d="M4 12h24v4H4Z" fill="#d7262b"/><path d="M16 12h12v4H16Z" fill="#fff0b0"/><path d="M0 15h4v3H0Zm28 0h4v3h-4Z" fill="#33070f"/><path d="M11 30q-1-4 2-5 0 2 2 1 1-1 1-2 4 2 5 6Z" fill="#f2a52c"/>`,
  鳥籠: `<path d="M16 5V1" stroke="#8a5522" stroke-width="2.5"/><path d="M5 27V14Q5 4 16 4t11 10v13Z" fill="#f6dfa8" stroke="#8a5522" stroke-width="2.500"/><path d="M8 20q0-6 6-6 2-3 5-1l3 1-3 1q1 7-6 7-4 0-5-2Z" fill="#fff" stroke="#6b7a8a"/><circle cx="18" cy="13.500" r="1" fill="#33070f"/><path d="M10.500 5v22M16 4v23m5.500-22v22" stroke="#8a5522" stroke-width="1.200"/><path d="M3 26h26v4H3Z" fill="#8a5522"/>`,
  糖水: `<path d="M11 9q-3-3 0-6m5 6q-3-3 0-6m5 6q-3-3 0-6" stroke="#a89a8c" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M3 14h26q0 12-10 12h-6Q3 26 3 14Z" fill="#fff" stroke="#2f6fb5" stroke-width="2"/><ellipse cx="16" cy="14" rx="13" ry="4.500" fill="#8a2f1f"/><circle cx="11" cy="13" r="2.600" fill="#fff"/><circle cx="17" cy="15" r="2.600" fill="#ffd9e0"/><circle cx="21.500" cy="12.500" r="2.400" fill="#fff"/><path d="M8 21q4 3 8 0t8 0" stroke="#2f6fb5" stroke-width="1.500" fill="none"/><path d="M11 26h10v4H11Z" fill="#2f6fb5"/>`,
  花樽: `<path d="M11 2h10v3l-2 4q8 4 8 11 0 6-5 10H10Q5 26 5 20 5 13 13 9l-2-4Z" fill="#fff" stroke="#1f58b5" stroke-width="2"/><path d="M12 6h8M9 28h14" stroke="#1f58b5" stroke-width="2"/><path d="M16 13q4 3 0 6-4-3 0-6Zm-6 7q4-3 6 0-3 4-6 0Zm12 0q-4-3-6 0 3 4 6 0Zm-6 1q3 3 0 5-3-2 0-5Z" fill="#1f58b5"/>`,
  沙灘: `<circle cx="25" cy="7" r="5" fill="#ffd23f"/><path d="M0 16q4-4 8 0t8 0 8 0 8 0v9H0Z" fill="#3a9bd0"/><path d="M0 20q4-3 8 0t8 0 8 0 8 0" stroke="#fff" stroke-width="2" fill="none"/><path d="M0 24q16-5 32 0v8H0Z" fill="#f2cf87"/><path d="M9 28Q9 16 12 9" stroke="#8a5522" stroke-width="2.500" fill="none"/><path d="M12 9Q7 4 1 9q6-1 11 0Zm0 0q-1-7 7-7-5 3-7 7Zm0 0q7-2 9 5-5-4-9-5Zm0 0Q6 10 5 16q3-5 7-7Z" fill="#3a7d44"/>`,
  木船: `<path d="M15 3v17" stroke="#6b3a1c" stroke-width="2.500"/><path d="M17 4q10 3 10 14H17Z" fill="#c98a45"/><path d="M17 8h7m-7 4h9" stroke="#8a5522" stroke-width="1.300"/><path d="M13 6 5 18h8Z" fill="#f2e3c2" stroke="#8a5522"/><path d="M1 20h30l-5 8H7Z" fill="#8a4a22"/><path d="M3 23h26" stroke="#ffd23f" stroke-width="1.800"/><path d="M0 29q4-3 8 0t8 0 8 0 8 0v3H0Z" fill="#3a9bd0"/>`,
  綠屋: `<path d="M2 14h28v16H2Z" fill="#4fa37a"/><path d="M0 14 6 6h20l6 8Z" fill="#b5452f"/><path d="M10 9h12v5H10Z" fill="#4fa37a"/><path d="M9 9l7-6 7 6Z" fill="#b5452f"/><path d="M4 18h6v7H4Zm18 0h6v7h-6Z" fill="#fff"/><path d="M5.500 19.500h3V24h-3Zm18 0h3V24h-3Z" fill="#2b5a73"/><path d="M12 30V20q4-4 8 0v10Z" fill="#fff"/><path d="M13.500 30v-9q2.500-2 5 0v9Z" fill="#6b3a1c"/><path d="M0 14h32" stroke="#fff" stroke-width="2"/>`,
  菜籃: `<path d="M9 14Q4 6 9 3q5 2 4 10m1 1Q12 4 18 1q5 5 1 13" fill="#3a9a4d"/><circle cx="23" cy="11" r="5" fill="#e0572f"/><path d="M23 7V4" stroke="#3a7d44" stroke-width="2"/><path d="M2 14h28l-4 16H6Z" fill="#c98a45"/><path d="M4 20h24M5 25h22M11 14l1 16m9-16-1 16" stroke="#8a5522" stroke-width="1.500"/>`,
  三燈: `<path d="M16 31V9M6 14q0-4 10-4t10 4" stroke="#3f4a46" stroke-width="2.500" fill="none"/><path d="M10 31h12" stroke="#3f4a46" stroke-width="3"/><g fill="#ffd94f" stroke="#c98a1f" stroke-width="1.200"><circle cx="16" cy="6" r="4.500"/><circle cx="6" cy="17" r="4.500"/><circle cx="26" cy="17" r="4.500"/></g>`,
  紅樓: `<path d="M1 14h30v16H1Z" fill="#b53a2b"/><path d="M11 5h10v25H11Z" fill="#cf4a37"/><path d="M10 5h12l-6-4Z" fill="#8d2a1f"/><circle cx="16" cy="11" r="3.300" fill="#fff"/><path d="M16 9v2h1.500" stroke="#33070f" stroke-width="1"/><path d="M4 18h4v5H4Zm20 0h4v5h-4Z" fill="#ffe08a"/><path d="M13.500 30v-8h5v8Z" fill="#5a1c14"/><path d="M1 14h10m10 0h10" stroke="#f3ead9" stroke-width="1.800"/>`,
  城堡: `<path d="M4 14h6v16H4Zm18 0h6v16h-6Z" fill="#d9c4ea"/><path d="M10 18h12v12H10Z" fill="#efe3f7"/><path d="M12.500 10h7v9h-7Z" fill="#e4d2f0"/><path d="m3 14 4-8 4 8Zm18 0 4-8 4 8ZM11.500 10 16 1l4.500 9Z" fill="#4a63b8"/><path d="M13 30v-5q3-4 6 0v5Z" fill="#6a3f7a"/><path d="M6 18h2v3H6Zm18 0h2v3h-2Zm-9-5h2v3h-2Z" fill="#ffd45e"/>`,
  吊車: `<path d="M0 24q8-10 16-4 8-8 16 0v12H0Z" fill="#3a7d44"/><path d="M0 9 32 3" stroke="#5a5560" stroke-width="1.800"/><path d="M16 6v5" stroke="#5a5560" stroke-width="2"/><circle cx="16" cy="18" r="8" fill="#1c6fa8"/><path d="M9 15h14v4H9Z" fill="#cfeaf7"/><path d="M16 15v4" stroke="#1c6fa8" stroke-width="1.500"/>`,
  酒店: `<path d="M3 12h9v18H3Zm17 0h9v18h-9Z" fill="#c79a3a"/><path d="M10 4h12v26H10Z" fill="#e6bf5a"/><path d="M13 8h2v3h-2Zm4 0h2v3h-2Zm-4 6h2v3h-2Zm4 0h2v3h-2ZM5 16h2v3H5Zm3 0h2v3H8Zm14 0h2v3h-2Zm3 0h2v3h-2ZM5 22h2v3H5Zm20 0h2v3h-2Z" fill="#7a4a12"/><path d="M13.500 30v-8h5v8Z" fill="#7a4a12"/><path d="M16 4V0" stroke="#c9302b" stroke-width="2"/>`,
  熊貓: `<circle cx="7" cy="8" r="5" fill="#26232b"/><circle cx="25" cy="8" r="5" fill="#26232b"/><ellipse cx="16" cy="17" rx="13" ry="12" fill="#fff" stroke="#b9b2ac"/><ellipse cx="10.500" cy="16" rx="3.500" ry="4.300" fill="#26232b" transform="rotate(25 10.500 16)"/><ellipse cx="21.500" cy="16" rx="3.500" ry="4.300" fill="#26232b" transform="rotate(-25 21.500 16)"/><circle cx="11" cy="15.500" r="1.200" fill="#fff"/><circle cx="21" cy="15.500" r="1.200" fill="#fff"/><path d="M14 21h4l-2 2Z" fill="#26232b"/><path d="M13 25q3 2 6 0" stroke="#26232b" stroke-width="1.300" fill="none"/>`,
  利是: `<path d="M6 3h20v26H6Z" fill="${Rr}"/><path d="M6 3h20v8l-10 6L6 11Z" fill="${Dr}"/><circle cx="16" cy="17" r="5" fill="${O}"/><path d="M16 14v6m-3-3h6" stroke="${Dr}" stroke-width="1.500"/>`,
  布: `<rect x="4" y="5" width="7" height="23" rx="3" fill="#c2497f"/><rect x="12.500" y="3" width="7" height="25" rx="3" fill="#2a7f8a"/><rect x="21" y="6" width="7" height="22" rx="3" fill="${O}"/><path d="M4 11h7m-7 6h7m1.500-8h7m-7 7h7m-7 7h7M21 13h7m-7 7h7" stroke="#fff8" stroke-width="2"/>`,
  煲: `<path d="M9 9q-2-3 0-6m7 6q-2-3 0-6m7 6q-2-3 0-6" stroke="#b9a9a5" stroke-width="2" fill="none"/><path d="M3 14h26l-3 11q-1 3-4 3H10q-3 0-4-3Z" fill="#6b3a1c"/><ellipse cx="16" cy="14" rx="13" ry="4" fill="#fbf3dc"/><path d="m9 13 6 2m2-3 6 1" stroke="${Rr}" stroke-width="3" stroke-linecap="round"/>`,
  鐵: `<rect x="5" y="3" width="22" height="23" rx="6" fill="#c9302b"/><path d="M8 7h16v9H8Z" fill="#cfe6f5"/><path d="M16 7v9" stroke="#c9302b" stroke-width="2"/><circle cx="10" cy="21" r="2" fill="#ffe08a"/><circle cx="22" cy="21" r="2" fill="#ffe08a"/><path d="m9 26-4 5m18-5 4 5M6 29h20" stroke="#5a5560" stroke-width="2"/>`,
  廟: `<path d="M1 12q15-2 15-10 0 8 15 10l-3 4H4Z" fill="#d9912b"/><path d="M6 16h20v13H6Z" fill="#c9302b"/><path d="M13 20h6v9h-6Z" fill="#3a070a"/><path d="M8 16v13m16-13v13" stroke="#e0b43c" stroke-width="2.500"/><path d="M3 29h26v3H3Z" fill="#b9a9a5"/><path d="M4 16h24" stroke="#17614a" stroke-width="2"/>`,
  燒味: `<path d="M4 3h24" stroke="#5a5560" stroke-width="2.500"/><path d="M11 3v5m11-5v5" stroke="#5a5560" stroke-width="1.500"/><path d="M11 7q-3 3 0 6-7 6-4 13 4 5 8 0 3-7-4-13 2-3 0-6Z" fill="#a8431a"/><path d="M12 14q5 6 2 13-2 2-4 1 5-5 2-14Z" fill="#7a2a0c"/><path d="M18 8h9v19h-9Z" fill="#b83a1c"/><path d="M18 12h9m-9 5h9m-9 5h9" stroke="#f0b27a" stroke-width="2"/>`,
  梯: `<path d="M20 2h11v28H20Z" fill="#8f83b5"/><path d="M23 6h2v3h-2Zm4 0h2v3h-2Zm-4 6h2v3h-2Zm4 0h2v3h-2Zm-4 6h2v3h-2Zm4 0h2v3h-2Z" fill="#ffe08a"/><path d="M1 30h6v-5h5v-5h5v-5h5" fill="none" stroke="#5a5560" stroke-width="3"/><path d="M1 22 18 7" stroke="#c9302b" stroke-width="3"/><path d="M0 14 17 1l4 4L3 20Z" fill="#9bd0e0" opacity=".7"/>`,
  傘: `<path d="M0 24q16-6 32 0v8H0Z" fill="#4b4a52"/><path d="M16 7v20" stroke="#6b3a1c" stroke-width="2"/><path d="M2 14Q6 2 16 3t14 11q-4-3-7 0-3-3-7 0-4-3-7 0-3-3-7 0Z" fill="#e07b1f"/><path d="M9 14q1-9 7-11 6 2 7 11-3-3-7 0-4-3-7 0Z" fill="#fff"/><circle cx="26" cy="23" r="3.500" fill="#c9302b"/>`,
  瓶: `<path d="M12 2h8v3q-2 2 0 5 8 4 7 12-1 7-6 8h-10q-5-1-6-8-1-8 7-12 2-3 0-5Z" fill="#f6f4ee"/><path d="M12 2h8v3h-8Z" fill="#1f58b5"/><path d="M6 17q10 4 20 0M7 25q9 4 18 0" stroke="#1f58b5" stroke-width="1.800" fill="none"/><circle cx="16" cy="21.500" r="3" fill="none" stroke="#1f58b5" stroke-width="1.800"/>`,
  堂: `<path d="M16 0v5m-2-3h4" stroke="${K}" stroke-width="1.500"/><path d="m16 4 7 8H9Z" fill="#fff"/><path d="M6 12h20v18H6Z" fill="#f3c94b"/><path d="M18 12h8v18h-8Z" fill="#d9a92c"/><path d="M5 12h22v2.500H5Zm0 9h22v2H5Z" fill="#fff"/><path d="M13.500 30v-5q2.500-3 5 0v5Z" fill="#2f6b4c"/><path d="M9 16h3v4H9Zm5.500 0h3v4h-3Zm5.500 0h3v4h-3Z" fill="#2f6b4c"/>`,
  快船: `<path d="M2 17h26l3 3-4 5H4Z" fill="${Rr}"/><path d="M6 9h16l6 8H4Z" fill="#fff"/><path d="M8 11h4v4H7Zm5.500 0h4v4h-4Zm5.500 0h2l3 4h-5Z" fill="#234"/><path d="M9 25v4m13-4v4" stroke="#5a5560" stroke-width="2.500"/><path d="M0 30q4-3 8 0t8 0 8 0 8 0" stroke="#4b9ac0" stroke-width="2" fill="none"/>`,
  差館: `<path d="M3 12h26v18H3Z" fill="#2b4d8c"/><path d="M1 12 16 3l15 9Z" fill="#1b3466"/><path d="M13 20h6v10h-6Z" fill="#0d1c3a"/><path d="M6 16h4v5H6Zm16 0h4v5h-4Z" fill="#ffe08a"/><path d="M8 16v5m16-5v5" stroke="#1b3466"/><circle cx="16" cy="9" r="2.500" fill="${O}"/><path d="M14 0h4v3h-4Z" fill="#3aa0ff"/>`,
  燈: `<path d="M16 2q10 0 10 10 0 5-4 8l-1 4H11l-1-4q-4-3-4-8Q6 2 16 2Z" fill="#ffd94a"/><path d="M12 25h8v3h-8Zm1 3.500h6V31h-6Z" fill="#8d8a94"/><path d="m17 6-5 8h4l-2 7 6-9h-4Z" fill="#e07b1f"/>`,
  馬: `<path d="M7 30q-1-9 3-13L6 13l3-7 7-5 1 4q9 3 10 13l2 12h-9l-2-8-5 2-1 6Z" fill="#8a4a1c"/><path d="M17 5q9 3 10 13l2 12h-4q1-14-9-22Z" fill="#3a1a0a"/><circle cx="13" cy="9" r="1.500" fill="#fff"/><path d="m6 13 6 3 5-7" stroke="${Rr}" stroke-width="2" fill="none"/>`,
  稅: `<path d="M5 2h18l4 4v24H5Z" fill="#f3e6cf"/><path d="M9 8h10M9 12h14M9 16h14" stroke="#8f7a72" stroke-width="2"/><circle cx="18" cy="23" r="5.500" fill="none" stroke="${Rr}" stroke-width="2"/><path d="M15 23h6m-3-3v6" stroke="${Rr}" stroke-width="2"/>`,
  哨: `<path d="M12 2h8v13h-8Z" fill="${K}"/><circle cx="16" cy="5.500" r="2.500" fill="#ff5a4a"/><circle cx="16" cy="11.500" r="2.500" fill="#4a4a4a"/><path d="M16 15v5" stroke="${K}" stroke-width="2"/><path d="M1 22h30v9H1Z" fill="#4b4a52"/><path d="M4 23h4v7H4Zm7 0h4v7h-4Zm7 0h4v7h-4Zm7 0h4v7h-4Z" fill="#fff"/>`,
  骰: `<rect x="2" y="8" width="17" height="17" rx="4" fill="${Rr}" transform="rotate(-10 10 16)"/><circle cx="7" cy="13" r="1.800" fill="#fff"/><circle cx="14" cy="19" r="1.800" fill="#fff"/><circle cx="10.500" cy="16" r="1.800" fill="#fff"/><rect x="15" y="13" width="15" height="15" rx="4" fill="#fff" stroke="#d9c4c0" transform="rotate(12 22 20)"/><circle cx="22.500" cy="20.500" r="3.200" fill="${Rr}"/>`,
  風車: `<path d="M16 16v15" stroke="#6b3a1c" stroke-width="2.500"/><path d="M16 14Q8 12 9 3q7 1 7 11Z" fill="${Rr}"/><path d="M16 14Q18 6 27 7q-1 7-11 7Z" fill="${O}"/><path d="M16 14q8 2 7 11-7-1-7-11Z" fill="#2f9e5b"/><path d="M16 14Q14 22 5 21q1-7 11-7Z" fill="#2a7fc0"/><circle cx="16" cy="14" r="2.500" fill="#fff"/>`,
  遙控: `<rect x="4" y="5" width="24" height="24" rx="6" fill="#1c4fa0"/><path d="M4 21h24v2q0 6-6 6H10q-6 0-6-6Z" fill="#143a78"/><g fill="#fff"><circle cx="11" cy="11" r="2.300"/><circle cx="21" cy="11" r="2.300"/><circle cx="16" cy="16" r="2.300"/><circle cx="11" cy="21" r="2.300"/><circle cx="21" cy="21" r="2.300"/></g>`,
  平安符: `<path d="M16 1v5" stroke="#c9302b" stroke-width="2"/><circle cx="16" cy="6" r="2.500" fill="none" stroke="#c9302b" stroke-width="1.800"/><path d="m9 8h14l3 5v17H6V13Z" fill="#c9302b"/><path d="M10 14h12v13H10Z" fill="#ffd95e"/><path d="M16 15v11m-4-8h8m-9 4h10" stroke="#8e1a1c" stroke-width="2.200"/>`,
  的士: `<path d="M13 4h6v4h-6Z" fill="#ffd23f"/><path d="M8 8h16l4 8H4Z" fill="#fff6e0"/><path d="M10 10h5v5H7Zm7 0h5l3 5h-8Z" fill="#3f7fa0"/><path d="M2 15h28v10H2Z" fill="#26232b"/><circle cx="6" cy="19" r="2" fill="#ffd95e"/><circle cx="26" cy="19" r="2" fill="#ffd95e"/><path d="M11 18h10v4H11Z" fill="#fff6e0"/><path d="M4 25h6v4H4Zm18 0h6v4h-6Z" fill="#5a5560"/>`,
  炮仗: `<path d="M15 2v26" stroke="#8a5522" stroke-width="2"/><g fill="#d7262b" stroke="#8e1a1c"><path d="m14 7-9-3-2 5 9 3Zm2 0 9-3 2 5-9 3Zm-2 8-9-3-2 5 9 3Zm2 0 9-3 2 5-9 3Z"/></g><path d="m5 4-2 5m22-5 2 5M5 12l-2 5m22-5 2 5" stroke="#ffd23f" stroke-width="2"/><path d="m15 20 2 4 5-2-2 4 4 3-5 1-4 2-4-2-5-1 4-3-2-4 5 2Z" fill="#f5a623"/>`,
  塞車: `<path d="M7 3h18l2 7H5Z" fill="#7fb2e5"/><path d="M3 9h26v7H3Z" fill="#2b6cb0"/><path d="M8 18h16l3 6H5Z" fill="#ffe0b0"/><path d="M3 23h26v6H3Z" fill="#c9302b"/><path d="M5 11h4v2H5Zm18 0h4v2h-4ZM5 25h4v2H5Zm18 0h4v2h-4Z" fill="#ffd95e"/><path d="M5 16h4v2H5Zm18 0h4v2h-4ZM5 29h4v2H5Zm18 0h4v2h-4Z" fill="#33272a"/>`,
  換位: `<path d="M4 11h17V5l9 9-9 9v-6H4Z" fill="#c9302b" transform="translate(0 -3)"/><path d="M28 21H11v-6l-9 9 9 9v-6h17Z" fill="#1f6fa8" transform="translate(0 -2)"/>`,
  羊: `<path d="M9 22v8m5-8v8m5-8v8m4-8v8" stroke="#5a4636" stroke-width="2.500"/><g fill="#fff" stroke="#cbbfae"><circle cx="11" cy="17" r="6"/><circle cx="17" cy="13" r="6"/><circle cx="22" cy="18" r="6"/><circle cx="16" cy="20" r="6"/></g><path d="M12 14h10v9H11Z" fill="#fff"/><path d="M3 9q6-4 9 1l-1 6q-3 3-6 0Z" fill="#5a4636"/><path d="M4 9Q0 5 4 3q4 0 3 4m4 2q4-1 4-5" fill="none" stroke="#d9a92c" stroke-width="2.200"/><circle cx="7" cy="11" r="1.200" fill="#fff"/>`,
  圍板: `<path d="M4 6v25m24-25v25M12 6v25m8-25v25" stroke="#6d6a72" stroke-width="2.500"/><path d="M1 8h30v18H1Z" fill="#2f8f63"/><path d="M1 8h30v4H1Zm0 14h30v4H1Z" fill="#ffd23f"/><path d="m3 8h4l-4 4H1v-2Zm9 0h4l-4 4H8Zm9 0h4l-4 4h-4Zm9 0h1v3l-1 1h-4ZM3 22h4l-4 4H1v-2Zm9 0h4l-4 4H8Zm9 0h4l-4 4h-4Zm9 0h1v3l-1 1h-4Z" fill="#33272a"/><path d="m11 20 7-6m-1-2 4 4-2 2-4-4Z" stroke="#fff" stroke-width="2" fill="#fff"/>`,
  鏡: `<circle cx="16" cy="12" r="10.500" fill="#d4ab35"/><circle cx="16" cy="12" r="7.500" fill="#bfe3f2"/><path d="m11 13 6-6m-3 9 7-7" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><path d="M13 22h6l1 9h-8Z" fill="#9a5b25"/>`,
  蕉皮: `<path d="M13 3h5l1 5h-7Z" fill="#6b3a1c"/><path d="M12 7h7q3 6 11 15 0 5-4 5Q18 23 16 17 14 25 5 29q-4-1-3-5Q10 16 12 7Z" fill="#ffd23f" stroke="#b07a14" stroke-width="1.500"/><path d="M16 9v18q-3 2-4 0-1-9 2-18Z" fill="#fff3b8" stroke="#b07a14" stroke-width="1.200"/>`,
  刮刮樂: `<path d="M2 6h28v20H2Z" fill="${Rr}"/><path d="M5 12h22v11H5Z" fill="#c9c6cf"/><path d="m6 21 5-7 3 5 4-6 3 6 4-5" stroke="#ffd95e" stroke-width="3.500" fill="none" stroke-linejoin="round"/><path d="M7 9h12" stroke="#ffd95e" stroke-width="2"/><circle cx="25" cy="25" r="5" fill="#ffd23f" stroke="#a9782a" stroke-width="1.500"/>`,
  雙份: `<path d="M3 4h13v19H3Z" fill="#8e1a1c"/><path d="M15 9h14v20H15Z" fill="${Rr}" stroke="#fff" stroke-width="1.200"/><circle cx="9" cy="11" r="3" fill="#ffd95e"/><circle cx="22" cy="17" r="3.500" fill="#ffd95e"/><path d="M18 24h8" stroke="#ffd95e" stroke-width="2"/>`,
  起樓紙: `<path d="M4 2h20l4 4v24H4Z" fill="#fff" stroke="#b9a9a5"/><path d="m16 7 8 7v10H8V14Z" fill="#2f8f63"/><path d="M14 17h4v7h-4Z" fill="#fff"/><path d="M8 27h16" stroke="#b9a9a5" stroke-width="2"/>`,
  槌: `<path d="m14 12 14 14-3 3-14-14Z" fill="#9a5b25"/><path d="M12 2 22 12l-4 4L8 6Z" fill="#6b3a1c"/><path d="m7 5 3-3m9 15 4-4M4 9l11 11" stroke="#d4ab35" stroke-width="3"/><path d="M2 27h15v4H2Z" fill="#6b3a1c"/>`,
  猜枚: `<path d="M3 5h9l1 12H2Z" fill="#fff"/><path d="M3 5h9l1 5H2Z" fill="${Rr}"/><path d="M20 5h9l1 12H19Z" fill="#fff"/><path d="M20 5h9l1 5H19Z" fill="#2b6cb0"/><path d="M8 20h16v10H8Z" fill="#fff" stroke="#b9a9a5"/><circle cx="12" cy="25" r="2" fill="${Rr}"/><circle cx="20" cy="25" r="2" fill="${Rr}"/><path d="m16 5 0 9m-3-4 3 4 3-4" stroke="#ffd23f" stroke-width="2" fill="none"/>`,
  大風: `<path d="M2 11h17q5 0 5-4t-4-4-4 3M2 17h24q5 0 4 5t-7 2M2 23h12q4 0 4 4t-4 3-3-3" fill="none" stroke="#2f8fb0" stroke-width="3" stroke-linecap="round"/>`,
  掘路: `<path d="M9 18 4 31m19-13 5 13" stroke="#6d6a72" stroke-width="3"/><path d="M1 7h30v12H1Z" fill="#fff"/><path d="M1 7h7L3 19H1Zm13 0h7l-6 12H8Zm13 0h4v4l-4 8h-6Z" fill="${Rr}"/><circle cx="7" cy="5" r="3" fill="#ffb21a"/><circle cx="25" cy="5" r="3" fill="#ffb21a"/>`,
  籤: `<path d="M9 17 5 3m7 13L11 1m5 15 2-14m1 15 7-12m-5 14 8-8" stroke="#ecd9ae" stroke-width="2"/><path d="M5.800 6 5 3m6.100 1L11 1m6.500 4 .5-3m6 6 2-3m1 7.800 2-1.800" stroke="${Rr}" stroke-width="2.600"/><path d="M6 14h20l-1 15q-9 4-18 0Z" fill="#9a5b25"/><path d="M19 14h7l-1 15q-3 1.500-6 1.800Z" fill="#74401a"/><ellipse cx="16" cy="14" rx="10" ry="2.500" fill="#5a2f12"/><path d="M6.300 18q10 3 19.400 0M7 27q9 3 18 0" stroke="#e0b43c" stroke-width="1.500" fill="none"/><path d="M12 20h8v6h-8Z" fill="${Rr}"/>`,
  桃: `<path d="M15 31c1-9-2-12-7-18m7 12c0-8 5-10 10-17m-9 11C14 11 17 7 15 3" stroke="#6b3a1c" stroke-width="2.500" fill="none"/><g fill="#f28aa5"><circle cx="8" cy="12" r="4"/><circle cx="15" cy="5" r="4"/><circle cx="25" cy="8" r="4"/><circle cx="20" cy="16" r="3.500"/><circle cx="11" cy="20" r="3"/></g><g fill="${O}"><circle cx="8" cy="12" r="1.300"/><circle cx="15" cy="5" r="1.300"/><circle cx="25" cy="8" r="1.300"/><circle cx="20" cy="16" r="1.300"/></g>`,
  波鞋: `<g transform="translate(0 5) scale(.333)"><path d="M8 14q10 8 22 0l22 20q8 6 26 8 12 2 12 12H8Z" fill="#fff" stroke="#33070f" stroke-width="3" stroke-linejoin="round"/><path d="M8 34q14 0 18 18H8Z" fill="#c9302b"/><path d="M52 34q8 6 26 8 12 2 12 10H70q-2-12-18-18Z" fill="#e0b43c"/><path d="m36 24 8-5m-1 11 8-5" stroke="#c9302b" stroke-width="4" stroke-linecap="round"/><path d="M6 52h85v5q0 4-4 4H10q-4 0-4-4Z" fill="#33070f"/></g>`,
  魚蛋: `<path d="M5 29 27 4" stroke="#a0622a" stroke-width="2"/><g fill="#eda53a"><circle cx="10" cy="23" r="5.500"/><circle cx="16.500" cy="16" r="5.500"/><circle cx="23" cy="9" r="5.500"/></g><path d="M6 25q4 4 9 0M12 18q5 4 10-1M19 11q4 4 9 0" stroke="#b5531c" stroke-width="2" fill="none"/>`,
  鐘樓: `<path d="M11 30V11h10v19Z" fill="#b5531c"/><path d="M17 30V11h4v19Z" fill="#8a3b12"/><path d="M10 11q6-13 12 0Z" fill="#e9dccb"/><path d="M16 5V1" stroke="${K}" stroke-width="1.500"/><circle cx="16" cy="16" r="3.300" fill="${W}"/><path d="M16 14v2h2" stroke="${K}" fill="none"/><path d="M9 30h14v-2H9Zm1-18h12v-2H10Z" fill="#e9dccb"/>`,
  船: `<path d="M7 9h18v5H7Z" fill="${W}"/><path d="M4 14h24v5H4Z" fill="#f3ead9"/><path d="M14 3h4v6h-4Z" fill="${K}"/><path d="M1 19h30l-4 8H5Z" fill="#1f6b4a"/><path d="M8 11h3m2 0h3m2 0h3M6 16h3m2 0h3m2 0h3m2 0h3" stroke="#1c4fa0" stroke-width="2"/><path d="M0 28q4-3 8 0t8 0 8 0 8 0" stroke="#4b9ac0" stroke-width="2" fill="none"/>`,
  橋: `<path d="M10 28V4m12 24V4" stroke="#8d8a94" stroke-width="3"/><path d="M10 5 1 20M10 5l6 15M22 5l-6 15M22 5l9 15M10 11l-5 9m17-9 5 9" stroke="#b9b4bd" stroke-width="1.300"/><path d="M0 21h32" stroke="${Rr}" stroke-width="3"/><path d="M0 28q4-3 8 0t8 0 8 0 8 0" stroke="#4b9ac0" stroke-width="2" fill="none"/>`,
  叮叮: `<rect x="6" y="3" width="20" height="24" rx="3" fill="#1f6b4a"/><path d="M8 6h16v6H8Zm0 10h16v6H8Z" fill="#ffe9a8"/><path d="M13 6v6m6-6v6m-6 4v6m6-6v6" stroke="#1f6b4a" stroke-width="1.500"/><path d="M16 3V0" stroke="${K}" stroke-width="1.500"/><circle cx="11" cy="28" r="2.300" fill="${K}"/><circle cx="21" cy="28" r="2.300" fill="${K}"/>`,
  撻: `<path d="M3 14h26l-5 12H8Z" fill="#d18a3c"/><path d="m8 15 3 10m5-10v11m8-11-3 10" stroke="#a0622a" stroke-width="1.500"/><ellipse cx="16" cy="13" rx="13" ry="6" fill="#e8b15c"/><ellipse cx="16" cy="13" rx="10" ry="4" fill="#ffd94a"/><path d="M10 12q4-2 7-1" stroke="${W}" stroke-width="1.500" fill="none"/>`,
  葡撻: `<path d="M3 14h26l-5 12H8Z" fill="#c47a2c"/><path d="m8 15 3 10m5-10v11m8-11-3 10" stroke="#8a4a12" stroke-width="1.500"/><ellipse cx="16" cy="13" rx="13" ry="6" fill="#dd9b45"/><ellipse cx="16" cy="13" rx="10" ry="4" fill="#f7c23b"/><g fill="#6b3310"><ellipse cx="12" cy="12" rx="2.500" ry="1.300"/><ellipse cx="19" cy="14.500" rx="3" ry="1.300"/><ellipse cx="20" cy="11" rx="1.600" ry=".9"/></g>`,
  纜車: `<path d="M0 30 32 14v18H0Z" fill="#3a7d44"/><path d="M1 28 32 12" stroke="${K}" stroke-width="1.500"/><g transform="rotate(-27 16 14)"><rect x="4" y="7" width="24" height="12" rx="2" fill="${Rr}"/><path d="M6 9h5v5H6Zm7 0h5v5h-5Zm7 0h5v5h-5Z" fill="#ffe9a8"/></g>`,
  關: `<path d="M3 9h26v5H3Z" fill="#1c4fa0"/><path d="M5 14h3v15H5Zm19 0h3v15h-3Z" fill="#8d8a94"/><path d="M8 20h16" stroke="${Rr}" stroke-width="3" stroke-dasharray="4 3"/><circle cx="12" cy="24" r="2" fill="${K}"/><path d="M9 31q0-5 3-5t3 5Z" fill="${K}"/><circle cx="19" cy="24" r="2" fill="${O}"/><path d="M16 31q0-5 3-5t3 5Z" fill="${O}"/><path d="M8 11.500h16" stroke="${W}" stroke-width="1.500"/>`,
  包: `<path d="M3 15Q4 4 16 4t13 11Z" fill="#e0a552"/><path d="M1 17q4-3 8 0t8 0 14-1l-2 5H4Z" fill="#8a4a22"/><path d="M4 21h24q0 7-6 7H10q-6 0-6-7Z" fill="#d1913f"/><path d="M10 8q3-2 6-2" stroke="#fff8" stroke-width="2" fill="none"/>`,
  軌: `<path d="M2 23h28v3H2Z" fill="#8d8a94"/><path d="M8 26v6m16-6v6" stroke="#8d8a94" stroke-width="3"/><path d="M3 22V11q0-3 3-3h17q6 4 7 14Z" fill="${W}"/><path d="M3 18h26l1 4H3Z" fill="#2a9d8f"/><path d="M6 11h5v5H6Zm7 0h5v5h-5Zm7 0h4l3 5h-7Z" fill="#234"/>`,
  奶茶: `<path d="M12 6 9 0" stroke="${K}" stroke-width="2"/><path d="M6 6h17l-2 21q0 2-2 2h-9q-2 0-2-2Z" fill="#f7efe6"/><path d="M7 11h15l-1.500 14q0 2-2 2h-7.500q-2 0-2-2Z" fill="#c4814a"/><path d="M23 12q7 0 6 6t-8 5" stroke="#e5d8ca" stroke-width="2.500" fill="none"/><path d="M4 30h22" stroke="${Rr}" stroke-width="2.500"/>`,
  波: `<rect x="1" y="4" width="30" height="25" rx="3" fill="#f4ede0"/><path d="M1 10q5-5 10 0t10 0 10 0m-30 7q5-5 10 0t10 0 10 0m-30 7q5-5 10 0t10 0 10 0" stroke="#22252c" stroke-width="3.500" fill="none"/>`,
  窗: `<path d="M2 3h28v26H2Z" fill="#f4ede0"/><path d="M5 7h9v18H5Zm13 0h9v18h-9Z" fill="${Rr}"/><path d="M9.500 7v18m13-18v18" stroke="#ffd9d0"/><path d="M6 11h7m-7 4h7m-7 4h7m6-8h7m-7 4h7m-7 4h7" stroke="${Dr}" stroke-width="1.300"/><path d="M0 3h32" stroke="#4a4f55" stroke-width="3"/>`,
  香: `<path d="M16 2v5" stroke="${K}" stroke-width="1.500"/><path d="M16 6 4 26h24Z" fill="none" stroke="#b5531c" stroke-width="2.500"/><path d="M12.500 13h7m-10 5h13m-16 5h19" stroke="#b5531c" stroke-width="2.500"/><path d="M28 26q3 3 0 6" stroke="#a9a1a6" stroke-width="1.500" fill="none"/><circle cx="28" cy="26" r="2" fill="${Rr}"/>`,
  三巴: `<path d="M16 1v5m-2-3h4" stroke="${K}" stroke-width="1.500"/><path d="m16 5 7 6H9Z" fill="#e8d3ac"/><path d="M8 11h16v6H8Zm-3 6h22v13H5Z" fill="#e8d3ac"/><path d="M18 11h6v6h3v13h-9Z" fill="#cfae7a"/><path d="M4 17h24M4 24h24" stroke="#a98652" stroke-width="1.500"/><path d="M14 30v-5h4v5Zm-6 0v-4h3v4Zm13 0v-4h3v4ZM9 19h3v4H9Zm5 0h4v4h-4Zm6 0h3v4h-3Zm-6-6h4v3h-4Z" fill="#4b2a1a"/>`,
  塔: `<path d="M16 0v7" stroke="${Rr}" stroke-width="1.500"/><path d="M14 7h4l1 24h-6Z" fill="#cfd3d8"/><path d="M16 7h2l1 24h-3Z" fill="#a3a9b1"/><path d="M8 10h16l-3 5H11Z" fill="#7f8791"/><path d="M8 10h16" stroke="${O}" stroke-width="2"/><path d="m9 31 5-9m9 9-5-9" stroke="#a3a9b1" stroke-width="2"/>`,
};
// 八款棋子
const TK = [
  [
    '醒獅',
    `<path d="M5 12Q4 2 16 3t11 9l2 9q-4 9-13 9T3 21Z" fill="${Rr}"/><path d="M4 21q12-6 24 0-3 8-12 8T4 21Z" fill="${O}"/><path d="M8 23h16l-2 4H10Z" fill="${Dr}"/><path d="M9 23h2v2H9Zm4 0h2v2h-2Zm4 0h2v2h-2Zm4 0h2v2h-2Z" fill="${W}"/><circle cx="10" cy="14" r="4.500" fill="${W}"/><circle cx="22" cy="14" r="4.500" fill="${W}"/><circle cx="10.500" cy="14.500" r="2" fill="${K}"/><circle cx="21.500" cy="14.500" r="2" fill="${K}"/><circle cx="16" cy="19" r="2.500" fill="#2f9e5b"/><circle cx="16" cy="6" r="3" fill="${O}"/><path d="m4 9-3-5 6 2m21 3 3-5-6 2" fill="${O}"/>`,
  ],
  [
    '菠蘿包',
    `<path d="M3 20Q3 6 16 6t13 14q0 6-6 6H9q-6 0-6-6Z" fill="#e09a3a"/><path d="M4 17Q5 6 16 6t12 11q-3 3-6 1t-6 1-6-1-6-1Z" fill="#ffd45e"/><path d="m9 9 13 9m-15-5 8 6M23 9 9 18m17-5-8 6M16 6l10 8M16 6 6 14" stroke="#d18a22" stroke-width="1.300"/>`,
  ],
  ['奶茶', IC.奶茶],
  ['葡撻', IC.葡撻],
  [
    '的士',
    `<path d="M8 13 11 6h10l4 7Z" fill="#e9e4e0"/><path d="M12 8h4v5h-6Zm5 0h3l3 5h-6Z" fill="#234"/><path d="M13 3h6v3h-6Z" fill="${O}"/><path d="M2 14q0-2 3-2h21q4 0 4 5v6H2Z" fill="${Rr}"/><path d="M2 20h28v3H2Z" fill="${Dr}"/><circle cx="9" cy="24" r="4" fill="${K}"/><circle cx="23" cy="24" r="4" fill="${K}"/><circle cx="9" cy="24" r="1.500" fill="#ccc"/><circle cx="23" cy="24" r="1.500" fill="#ccc"/><path d="M27 15h3v3h-3Z" fill="#ffe9a8"/>`,
  ],
  [
    '帆船',
    `<path d="M15 2v22" stroke="#6b3a1c" stroke-width="2"/><path d="M14 3Q3 9 4 21l10-1Z" fill="${Rr}"/><path d="M17 5q11 5 11 15H17Z" fill="#e4573d"/><path d="m10 6-4 14m15-12 3 12M5 14l9-1m3 0 10 1" stroke="${Dr}" stroke-width="1.200"/><path d="M2 23h28l-4 7H7Z" fill="#6b3a1c"/>`,
  ],
  [
    '點心',
    `<path d="M3 16h26v10q0 3-4 3H7q-4 0-4-3Z" fill="#d6a45c"/><path d="M3 21h26" stroke="#a0733a" stroke-width="2"/><ellipse cx="16" cy="16" rx="13" ry="5" fill="#f1dcb4"/><path d="M6 15q0-7 5-7t5 7q-5 3-10 0Z" fill="${W}"/><path d="M16 15q0-7 5-7t5 7q-5 3-10 0Z" fill="#f7efe6"/><circle cx="11" cy="8.500" r="1.800" fill="#f0873c"/><circle cx="21" cy="8.500" r="1.800" fill="#f0873c"/>`,
  ],
  [
    '紅中',
    `<rect x="7" y="3" width="20" height="27" rx="3" fill="#17614a"/><rect x="5" y="2" width="20" height="26" rx="3" fill="${W}"/><path d="M9 9h12v9H9Zm6-4v19" fill="none" stroke="${Rr}" stroke-width="2.800"/>`,
  ],
];
IC.的 = TK[4][1];
const sv = (s, l) => `<svg viewBox="0 0 32 32" ${l ? `role="img" aria-label="${l}"` : 'aria-hidden="true"'}>${s}</svg>`;
// 中央海景：上面是香港的樂園和吊車，中間大橋，下面澳門
// 棋盤中間用的版本：景物留出位置給大字、卡牌、彩蛋和按鈕，互相不遮住（位置見 css 的 .mid3）
const TALLART = (fw) =>
  `<circle cx="105" cy="-44" r="17" fill="#fff3c9"/>${fw(-58, -34, 18, '#9be0d0')}${fw(262, -40, 18, '#ffd45e')}${fw(34, -50, 11, '#ff8fa3')}${fw(186, -20, 11, '#9be0d0')}<path d="M-40-4q14-12 30-3 12-9 24 2 10 0 10 5h-68Zm210-52q12-10 26-3 11-7 20 2 8 0 8 5h-56Z" fill="#fff" opacity=".18"/>`;
// 石仔路上的花市：兩邊桃花，中間三個檔口
const STALL = (x, c, k) =>
  `<g transform="translate(${x} 404)"><path d="M3 14h50v40H3Z" fill="#fff6e2"/><path d="M3 14h4v46H3Zm46 0h4v46h-4Z" fill="#5a2c18"/><path d="M0 34h56v22H0Z" fill="#8a4a22"/><path d="M0 34h56v5H0Z" fill="#c98a45"/><g transform="translate(17 15) scale(.7)">${IC[k]}</g><path d="M-3 14 4 0h48l7 14Z" fill="${c}"/><path d="M8 14 13 0h8l-2 14Zm19 0V0h8l2 14Z" fill="#fff"/></g>`;
const TALLROAD = `${STALL(4, '#c9302b', '燈')}${STALL(77, '#e0b43c', '桃')}${STALL(150, '#17614a', '風車')}<g transform="translate(-62 398) scale(1.900)">${IC.桃}</g><g transform="translate(212 398) scale(1.900)">${IC.桃}</g>`;
// tall 是大地圖用的：上面多一截天空，下面多一截石仔路和花市
const MIDART = (
  win,
  fw,
  tall,
) => `<path d="${tall ? 'M-90-90h390v230' : 'M-90-60h390v200'}H-90Z" fill="url(#sky)"/>${tall ? TALLART(fw) : ''}${fw(-22, 30, 16, '#ffd45e')}${fw(232, 30, 16, '#ff8fa3')}
<path d="M-90 112q50-20 90-14 40-22 80-8 40-20 80-4 40-10 140 14v40H-90Z" fill="#2b2350"/>
${win(-70, 104, 24, 34, '#4a3a78')}${win(-42, 98, 18, 40, '#5a4488')}${win(-20, 106, 22, 32, '#3d3168')}${win(8, 100, 18, 38, '#6a4b90')}${win(30, 108, 24, 30, '#4a3a78')}
<g transform="translate(86 97) scale(1.300)">${IC.城堡}</g>
${win(136, 106, 20, 32, '#5a4488')}<circle cx="178" cy="118" r="15" fill="none" stroke="#fff" stroke-width="2"/><path d="M178 103v30m-15-15h30m-26-11 22 22m0-22-22 22" stroke="#fff" stroke-width=".8"/><path d="m178 118-8 20m8-20 8 20" stroke="#fff" stroke-width="2"/>${win(200, 100, 18, 38, '#4a3a78')}${win(222, 106, 26, 32, '#6a4b90')}${win(254, 98, 20, 40, '#3d3168')}
<path d="M-90 137h390v132H-90Z" fill="url(#sea)"/><path d="M-74 160h22m-14 72h24m90 20h30m60-4h24m76-86h22m-8 74h26" stroke="#ffd98a" stroke-width="2" stroke-linecap="round" opacity=".5"/>
<g transform="translate(86 176) scale(.9)"><path d="M18 2v26" stroke="#3b1c12" stroke-width="2"/><path d="M17 0Q1 7 3 24l14-1Z" fill="#e0392f"/><path d="M20 3q15 6 16 21H20Z" fill="#c42a26"/><path d="M-4 27h46l-6 9H4Z" fill="#5a2c18"/></g>
<path d="M62 262v-54m86 54v-54" stroke="#dfe3ea" stroke-width="4"/><path d="M62 211 26 235m36-24 36 24M148 211l-36 24m36-24 36 24" stroke="#dfe3ea" stroke-width="1.200"/><path d="M-90 236h390" stroke="#f3f0ec" stroke-width="6"/><path d="M-90 239h390" stroke="#c9302b" stroke-width="2.500"/>
<path d="M-90 268q40-10 100-3 60-11 110 0 60-9 180 2v150H-90Z" fill="#2f6b4c"/><path d="M-90 318q90-14 180-5t210-3v110H-90Z" fill="#24543c"/>
<g transform="translate(-30 291) scale(1.900)">${IC.三巴}</g><path d="M-36 351h73l6 8h-85Z" fill="#cfae7a"/><path d="M-42 359h85l6 8h-97Z" fill="#b8955f"/>
<g transform="translate(186 277) scale(1.700 2.810)">${IC.塔}</g>
<path d="M-90 367h390v${tall ? 120 : 60}H-90Z" fill="#f4ede0"/><path d="${(tall ? [376, 388, 400, 412, 424, 436, 448, 460, 472, 484] : [376, 388, 400]).map((y) => `M-90 ${y}${'q9.750-8 19.500 0t19.500 0'.repeat(10)}`).join('')}" stroke="#22252c" stroke-width="5" fill="none"/>${tall ? TALLROAD : ''}`;
// 特大地圖直放：上面再多一截夜空，下面多一條街的檔口
const MAXART = (fw) =>
  `<path d="M-90-210h390V-88H-90Z" fill="#152a55"/>${[
    [-40, -150, 20, '#ff8fa3'],
    [40, -118, 13, '#ffd45e'],
    [112, -160, 17, '#9be0d0'],
    [186, -112, 14, '#ff8fa3'],
    [250, -152, 20, '#ffd45e'],
  ]
    .map((x) => fw(...x))
    .join(
      '',
    )}<path d="M-90 486h390v150H-90Z" fill="#f4ede0"/><path d="${[496, 508, 520, 532, 544, 556, 568, 580, 592, 604, 616].map((y) => `M-90 ${y}${'q9.750-8 19.500 0t19.500 0'.repeat(10)}`).join('')}" stroke="#22252c" stroke-width="5" fill="none"/><g transform="translate(0 118)">${STALL(-36, '#17614a', '花樽')}${STALL(40, '#e0b43c', '糖水')}${STALL(116, '#c9302b', '包')}${STALL(192, '#1f58b5', '魚蛋')}</g>`;
const SCENE = (VB, mid) => {
  const win = (x, y, w, h, c) => {
    let o = '';
    for (let j = 0; j * 7 + 5 < h; j++)
      for (let i = 0; i * 6 + 4 < w; i++) if ((i * 7 + j * 5 + x) % 4) o += `M${x + 3 + i * 6} ${y + 4 + j * 7}h2.500v3h-2.500Z`;
    return `<path d="M${x} ${y}h${w}v${h}h${-w}Z" fill="${c}"/><path d="${o}" fill="#ffe08a"/>`;
  };
  const fw = (x, y, r, c) =>
    `<g stroke="${c}" stroke-width="2" stroke-linecap="round">${[...Array(10)]
      .map((_, i) => {
        const a = (i * Math.PI) / 5,
          p = (q) => `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`;
        return `<path d="M${p(r * 0.4)}L${p(r)}"/>`;
      })
      .join('')}</g>`;
  return `<svg class="scene" viewBox="${VB}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#152a55"/><stop offset="1" stop-color="#8a3a62"/></linearGradient><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c5a80"/><stop offset="1" stop-color="#0e3a5c"/></linearGradient></defs>
${
  mid
    ? mid > 3
      ? // 打橫的特大地圖：左右各反轉一次，風景接得上
        ['', 'translate(-180) scale(-1 1)', 'translate(600) scale(-1 1)'].map((t) => `<g transform="${t}">${MIDART(win, fw)}</g>`).join('')
      : MIDART(win, fw, mid > 1) + (mid > 2 ? MAXART(fw) : '')
    : `<path d="M-90-60h390v200H-90Z" fill="url(#sky)"/>${fw(48, 30, 20, '#ffd45e')}${fw(160, 24, 16, '#ff8fa3')}${fw(108, 16, 11, '#9be0d0')}
<path d="M-90 100q50-30 90-22 40-34 80-14 40-30 80-6 40-14 130 20v62H-90Z" fill="#2b2350"/>
${win(-60, 88, 26, 50, '#4a3a78')}${win(-30, 72, 20, 66, '#5a4488')}${win(-6, 92, 20, 46, '#4a3a78')}${win(16, 70, 18, 68, '#6a4b90')}${win(37, 84, 20, 54, '#3d3168')}
<g transform="translate(56 72) scale(2.200)">${IC.城堡}</g>
${win(134, 78, 20, 60, '#4a3a78')}<path d="M118 66 300 54" stroke="#e6f3ff" stroke-width="1.500"/><path d="M128 65v7m38-9v7m46-10v7" stroke="#e6f3ff" stroke-width="1.500"/><circle cx="128" cy="76" r="5.500" fill="#e0572f"/><circle cx="166" cy="74" r="5.500" fill="#ffd45e"/><circle cx="212" cy="71" r="5.500" fill="#3aa0d0"/><circle cx="176" cy="112" r="21" fill="none" stroke="#fff" stroke-width="2.500"/><path d="M176 91v42m-21-21h42m-36-15 30 30m0-30-30 30" stroke="#fff" stroke-width="1"/><path d="m176 112-11 26m11-26 11 26" stroke="#fff" stroke-width="2.500"/>${win(202, 82, 24, 56, '#5a4488')}${win(232, 94, 40, 44, '#4a3a78')}
<path d="M-90 137h390v132H-90Z" fill="url(#sea)"/><path d="M20 150h30m14 6h22m40-5h34m-140 20h20m90 4h28M10 235h26m80 8h34m-90 10h26" stroke="#ffd98a" stroke-width="2" stroke-linecap="round" opacity=".55"/>
<g transform="translate(60 150)"><path d="M18 2v26" stroke="#3b1c12" stroke-width="2"/><path d="M17 0Q1 7 3 24l14-1Z" fill="#e0392f"/><path d="M20 3q15 6 16 21H20Z" fill="#c42a26"/><path d="M-4 27h46l-6 9H4Z" fill="#5a2c18"/></g>
<path d="M58 246V162m94 84V162" stroke="#dfe3ea" stroke-width="5"/><path d="M58 166 6 203m52-37 40 37M58 178l-34 25m34-25 24 25M152 166l-40 37m40-37 52 37m-52-25-24 25m24-25 34 25" stroke="#dfe3ea" stroke-width="1.200"/><path d="M-90 204h390" stroke="#f3f0ec" stroke-width="7"/><path d="M-90 207h390" stroke="#c9302b" stroke-width="2.500"/><g fill="#e0b43c"><rect x="84" y="193" width="24" height="9" rx="2"/><path d="M116 196h10v6h-10Z" fill="#c9302b"/></g>
<path d="M-90 268q40-14 100-4 60-16 110 0 60-12 180 2v150H-90Z" fill="#2f6b4c"/><path d="M-90 300q90-18 180-6t210-4v130H-90Z" fill="#24543c"/>
<g transform="translate(36 254) scale(3.100)">${IC.三巴}</g><path d="M22 347h124l10 10H12Z" fill="#cfae7a"/><path d="M12 357h144l10 10H2Z" fill="#b8955f"/>
<g transform="translate(136 226) scale(2.600 4.300)">${IC.塔}</g>
<path d="M-90 367h390v60H-90Z" fill="#f4ede0"/><path d="${[376, 388, 400].map((y) => `M-90 ${y}${'q9.750-8 19.500 0t19.500 0'.repeat(10)}`).join('')}" stroke="#22252c" stroke-width="5" fill="none"/>`
}</svg>`;
};
const HERO = SCENE('0 0 210 406'),
  MID = SCENE('-90 0 390 406', 1),
  MIDTALL = SCENE('-90 -80 390 563', 2),
  MIDMAX = SCENE('-90 -200 390 823', 3),
  MIDLONG = SCENE('-323 0 857 406', 4);
