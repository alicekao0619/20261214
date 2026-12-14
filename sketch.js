// 宣告 Three.js 場景、透視攝影機、正交攝影機、目前啟用攝影機與渲染器全域變數
let scene, perspCamera, orthoCamera, activeCamera, renderer;
// 定義控制攝影機視野縮放大小的 viewSize 變數（數值越小畫面越近、越大越遠）
let viewSize = 18;
// 宣告儲存所有會從一點移動到另一點的路人、腳踏車騎士、小狗與小貓陣列
let travelers = [];
// 宣告儲存場景中五個集章點資料與 3D 物件的陣列
let stampPoints = [];
// 宣告玩家 3D 角色群組物件的全域變數
let player;
// 宣告模擬太陽光的方向光與半球環境光全域變數，方便隨玩家移動與切換日夜氛圍
let sunLight, hemiLight;
// 宣告滑鼠上下移動控制的畫面俯視角度偏移量（範圍 0 至 15 度）
let cameraTiltDeg = 0;
// 宣告滑鼠長按右鍵拖拽畫面的水平平移偏移向量
let cameraPanOffset;
// 記錄目前是否正在長按滑鼠右鍵進行拖拽
let isRightDragging = false;
// 記錄上一幀滑鼠的 X 軸螢幕座標
let prevMouseX = 0;
// 記錄上一幀滑鼠的 Y 軸螢幕座標
let prevMouseY = 0;
// 宣告左上角集章進度文字與圓點指示器的介面元素參考變數
let stampProgressLabel, stampDotElements = [];
// 宣告左上角名稱輸入框參考，方便加入遊戲時同步名稱
let uiNameInput;

// ============================================================================
// 老師的全班共用多人連線伺服器設定（使用專案既有的 mp.js）
// ============================================================================
// SERVER_URL 於 scene.js 統一宣告，供此檔案的 MP.connect 使用

// 儲存其他線上玩家的 3D 角色模型與目標座標（Key 為玩家 id）
const remotePlayers = {};
// 記錄上一次發送移動封包的時間戳記，避免過度頻繁發送
let lastMoveSentTime = 0;
// 角色編號對應的上衣色票
const CHAR_SHIRT_COLORS = ['#ff9f1c', '#3498db', '#ef4444', '#10b981'];

// 記錄本地玩家的答題進度與連線狀態
const multiState = {
  joined: false,
  myId: null,
  nickname: '冒險家',
  charId: 0,
  correctCount: 0,
  firstTryCorrect: 0,
  answeredCorrectly: [false, false, false, false, false, false],
  attempted: [false, false, false, false, false, false]
};

// p5.js 的初始化函式，在程式啟動時執行一次
function setup() {
  // 建立一個與視窗同寬高的 p5.js 輔助畫布以接收滑鼠與鍵盤事件
  let cnv = createCanvas(windowWidth, windowHeight);
  // 將 p5.js 畫布固定在瀏覽器視窗的左上角 (0, 0)
  cnv.position(0, 0);
  // 清除 p5.js 畫布背景使其保持透明，避免遮蓋下方的 3D 畫面
  clear();

  // 初始化畫面右鍵拖拽平移偏移向量為 (0, 0, 0)
  cameraPanOffset = new THREE.Vector3(0, 0, 0);

  // 停用瀏覽器預設的滑鼠右鍵選單，確保長按右鍵拖拽畫面時不會跳出選單
  document.addEventListener('contextmenu', function (e) {
    e.preventDefault();
  });

  // 初始化 Three.js 的 3D 場景物件
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#ACD6FF');
  scene.fog = new THREE.FogExp2('#ACD6FF', 0.006);

  // 計算目前視窗的寬高比
  let aspect = windowWidth / windowHeight;
  perspCamera = new THREE.PerspectiveCamera(45, aspect, 0.1, 1000);
  orthoCamera = new THREE.OrthographicCamera(-viewSize * aspect, viewSize * aspect, viewSize, -viewSize, 0.1, 1000);
  activeCamera = perspCamera;

  // 建立 WebGL 渲染器並開啟抗鋸齒功能
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(windowWidth, windowHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  // 呼叫 scene.js 中的初始化函式，建構原本完整 3D 場景
  initSceneObjects();
  // 建立左上角的集章進度與角色外觀設定介面
  createCustomizationUI();
  // 初始化顯示目前 0 / 5 的集章進度狀態
  updateStampProgressUI(0, stampPoints.length);
  // 更新攝影機與太陽光位置
  updateCameraPosition();
  updateSunPosition();

  // 綁定多人遊戲加入與聊天室介面事件
  initMultiplayerUI();
}

// p5.js 的主繪圖迴圈函式，每秒自動執行約 60 次
function draw() {
  clear();

  // 更新本地玩家鍵盤移動與關節擺動動畫
  updatePlayer();
  // 更新所有走路路人、腳踏車騎士、小狗與小貓的移動
  updateTravelers();
  // 更新五個集章點並偵測玩家碰觸
  updateStampPoints();
  // 透過 MP.move 同步本地玩家位置，並平滑更新其他線上玩家 3D 模型
  syncMultiplayerPlayers();
  // 更新透視與正交攝影機位置
  updateCameraPosition();
  // 更新太陽光位置使其跟著玩家移動
  updateSunPosition();

  // 渲染 3D 場景
  renderer.render(scene, activeCamera);
}

// ============================================================================
// 多人連線 UI 與 MP (mp.js) 事件綁定
// ============================================================================
function initMultiplayerUI() {
  const joinBtn = document.getElementById('join-btn');
  const joinNickInput = document.getElementById('join-nickname');
  const joinCharSelect = document.getElementById('join-char');
  const chatInput = document.getElementById('chat-input');
  const chatSendBtn = document.getElementById('chat-send-btn');

  // 註冊 MP 事件監聽（在連線前或連線後皆可安全註冊）
  setupMPListeners();

  joinBtn.addEventListener('click', () => {
    const rawName = joinNickInput.value.trim();
    const nickname = Array.from(rawName).slice(0, 12).join('') || '冒險家';
    const charId = parseInt(joinCharSelect.value, 10) || 0;

    multiState.joined = true;
    multiState.nickname = nickname;
    multiState.charId = charId;

    // 同步更新本地角色頭頂名牌、左上角名稱框與對應角色顏色
    if (uiNameInput) uiNameInput.value(nickname);
    if (typeof updatePlayerName === 'function') updatePlayerName(nickname);
    if (typeof updatePlayerCustomization === 'function') {
      updatePlayerCustomization({ shirtColor: CHAR_SHIRT_COLORS[charId % CHAR_SHIRT_COLORS.length] });
    }

    // 呼叫 mp.js 的 MP.connect 連線到老師的全班共用伺服器
    MP.connect(SERVER_URL, {
      name: nickname,
      look: charId,
      room: ''
    });

    // 廣播自訂進場歡迎訊息（使用 MP.send）
    MP.send('hello', { nickname: nickname, charId: charId });

    // 隱藏加入遮罩並顯示排行榜與聊天室
    document.getElementById('join-overlay').classList.add('hidden');
    document.getElementById('multiplayer-hud').classList.remove('hidden');
  });

  joinNickInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinBtn.click();
  });

  // 聊天室發送訊息（使用 MP.chat）
  function sendChatMessage() {
    if (!multiState.joined) return;
    const msg = chatInput.value.trim();
    if (!msg) return;
    MP.chat(msg);
    chatInput.value = '';
  }

  chatSendBtn.addEventListener('click', sendChatMessage);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChatMessage();
  });
}

// 集中註冊所有 MP (mp.js) 監聽器
function setupMPListeners() {
  // 1. 監聽全班玩家列表與即時座標更新：MP.on('players', ...)
  MP.on('players', (allPlayers) => {
    if (!allPlayers || !scene) return;

    // 兼容陣列或物件格式的玩家清單
    const playerMap = {};
    if (Array.isArray(allPlayers)) {
      allPlayers.forEach((p) => {
        if (p && p.id) playerMap[p.id] = p;
      });
    } else {
      Object.assign(playerMap, allPlayers);
    }

    const mySocketId = MP.me || MP.id || (MP.socket && MP.socket.id) || multiState.myId;
    const ids = Object.keys(playerMap);

    // 更新線上人數顯示
    const onlineEl = document.getElementById('online-count');
    if (onlineEl) onlineEl.textContent = `線上: ${ids.length}`;

    // 移除已離線玩家的 3D 模型
    for (const id in remotePlayers) {
      if (!playerMap[id]) {
        scene.remove(remotePlayers[id].group);
        delete remotePlayers[id];
      }
    }

    // 新增或更新其他線上玩家的目標座標
    for (const id of ids) {
      const p = playerMap[id];
      const nickname = p.name || p.nickname || '同學';
      const charId = p.look ?? p.charId ?? 0;
      const targetRot = p.r ?? p.rotation ?? p.facing ?? 0;

      // 透過 ID 或暱稱比對排除自己，避免重複繪製
      if (p.me || (mySocketId && id === mySocketId) || (!mySocketId && nickname === multiState.nickname)) {
        multiState.myId = id;
        continue;
      }

      if (!remotePlayers[id]) {
        const shirtHex = CHAR_SHIRT_COLORS[charId % CHAR_SHIRT_COLORS.length];
        const rig = buildCapsuleCharacterRig(shirtHex, 0x3e2723);
        const group = rig.rootGroup;
        group.position.set(p.x ?? 7, DECK_Y, p.z ?? -4);
        group.rotation.y = targetRot;

        const nameSprite = createRemoteNameSprite(nickname);
        group.add(nameSprite);

        group.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        scene.add(group);
        remotePlayers[id] = {
          group,
          rig,
          targetX: p.x ?? 7,
          targetZ: p.z ?? -4,
          targetRot: p.rotation ?? p.facing ?? 0,
          phase: 0
        };
      } else {
        remotePlayers[id].targetX = p.x ?? remotePlayers[id].targetX;
        remotePlayers[id].targetZ = p.z ?? remotePlayers[id].targetZ;
        remotePlayers[id].targetRot = targetRot;
      }
    }
  });

  // 2. 監聽即時排行榜更新：MP.on('rank', ...)
  MP.on('rank', (rankList) => {
    const ul = document.getElementById('rank-list');
    if (!ul) return;

    if (!Array.isArray(rankList) || rankList.length === 0) {
      ul.innerHTML = '<li class="empty-tip">尚無人完成六題全對...</li>';
      return;
    }

    ul.innerHTML = rankList
      .map(
        (item, idx) => `
        <li>
          <strong>#${item.rank || idx + 1} ${escapeHTML(item.nickname || '玩家')}</strong>
          <span class="rank-time">${item.elapsedSeconds ?? item.time ?? '-'}秒</span>
          <div class="rank-sub">第一次就答對：${item.firstTryCorrect ?? 0} / 6 題</div>
        </li>
      `
      )
      .join('');
  });

  // 3. 監聽全班聊天室訊息：MP.on('chat', ...)
  MP.on('chat', (data) => {
    const sender = (data && (data.name || data.nickname)) || '同學';
    const text = (data && (data.text || data.message || data.msg)) || (typeof data === 'string' ? data : '');
    if (text) appendChatLine(sender, text);
  });

  // 4. 監聽老師重置開新局事件
  const handleReset = () => {
    multiState.correctCount = 0;
    multiState.firstTryCorrect = 0;
    multiState.answeredCorrectly = [false, false, false, false, false, false];
    multiState.attempted = [false, false, false, false, false, false];
    updateQuizHUD();
    appendChatLine('系統', '老師已開啟新一局，答題進度已重置！');
  };
  MP.on('game_reset', handleReset);
  MP.on('reset', handleReset);

  // 5. 監聽自訂擴充事件：MP.onMessage(type, fn)
  MP.onMessage('hello', (data) => {
    if (data && data.nickname) appendChatLine('系統', `${data.nickname} 加入了 3D 教室！`);
  });
  MP.onMessage('stamp', (data) => {
    if (data && data.nickname) appendChatLine('系統', `${data.nickname} 收集到了第 ${data.count} 個印章！`);
  });
}

// 在聊天室框內新增一則對話訊息
function appendChatLine(sender, text) {
  const box = document.getElementById('chat-messages');
  if (!box) return;
  const div = document.createElement('div');
  div.className = 'chat-msg';
  div.innerHTML = `<strong>${escapeHTML(sender)}：</strong>${escapeHTML(text)}`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

// 為其他線上玩家建立 3D 頭頂名牌精靈
function createRemoteNameSprite(nickname) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.font = 'bold 44px "Microsoft JhengHei", sans-serif';
  const textWidth = ctx.measureText(nickname).width;
  const boxWidth = Math.min(488, Math.max(150, textWidth + 64));
  const boxHeight = 70;
  const boxX = (512 - boxWidth) / 2;
  const boxY = (128 - boxHeight) / 2;
  const r = boxHeight / 2;

  ctx.beginPath();
  ctx.moveTo(boxX + r, boxY);
  ctx.lineTo(boxX + boxWidth - r, boxY);
  ctx.arc(boxX + boxWidth - r, boxY + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(boxX + r, boxY + boxHeight);
  ctx.arc(boxX + r, boxY + r, r, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(nickname, 256, 66);

  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(2.3, 0.58, 1);
  sprite.position.set(0, 1.95, 0);
  return sprite;
}

// 每幀透過 MP.move 發送自己的移動座標，並平滑插值移動其他玩家
function syncMultiplayerPlayers() {
  if (multiState.joined && player) {
    const now = millis();
    if (now - lastMoveSentTime >= 50) {
      lastMoveSentTime = now;
      // 呼叫 mp.js 的 MP.move 傳送 x, z 與面向角度
      MP.move(
        Number(player.position.x.toFixed(2)),
        Number(player.position.z.toFixed(2)),
        Number(player.rotation.y.toFixed(3))
      );
    }
  }

  for (const id in remotePlayers) {
    const rp = remotePlayers[id];
    const dx = rp.targetX - rp.group.position.x;
    const dz = rp.targetZ - rp.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.01) {
      rp.group.position.x += dx * 0.25;
      rp.group.position.z += dz * 0.25;
      rp.group.rotation.y = rp.targetRot;
      rp.phase += 0.24;
      const swing = Math.sin(rp.phase) * 0.6;
      rp.rig.leftLegJoint.rotation.x = swing;
      rp.rig.rightLegJoint.rotation.x = -swing;
      rp.rig.leftArmJoint.rotation.x = -swing * 0.8;
      rp.rig.rightArmJoint.rotation.x = swing * 0.8;
    } else {
      rp.rig.leftLegJoint.rotation.x *= 0.8;
      rp.rig.rightLegJoint.rotation.x *= 0.8;
      rp.rig.leftArmJoint.rotation.x *= 0.8;
      rp.rig.rightArmJoint.rotation.x *= 0.8;
    }
  }
}

// 透過 MP.progress 回報答題進度給全班伺服器（questionIndex: 0~5）
window.submitQuizAnswer = function (questionIndex, isCorrect) {
  if (!multiState.joined) return;
  if (questionIndex < 0 || questionIndex >= 6) return;
  if (multiState.answeredCorrectly[questionIndex]) return;

  if (isCorrect) {
    multiState.answeredCorrectly[questionIndex] = true;
    multiState.correctCount += 1;
    if (!multiState.attempted[questionIndex]) {
      multiState.firstTryCorrect += 1;
    }
    updateQuizHUD();
    // 呼叫 mp.js 的 MP.progress 回報答對題數與第一次答對題數
    MP.progress(multiState.correctCount, multiState.firstTryCorrect);
  } else {
    multiState.attempted[questionIndex] = true;
  }
};

function updateQuizHUD() {
  const progEl = document.getElementById('quiz-progress');
  const firstEl = document.getElementById('quiz-first');
  if (progEl) progEl.textContent = `${multiState.correctCount} / 6`;
  if (firstEl) firstEl.textContent = multiState.firstTryCorrect;
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// 左上角原有角色與場景設定介面
// ============================================================================
function createCustomizationUI() {
  const panel = createDiv('');
  panel.addClass('custom-panel');

  const stampBox = createDiv('');
  stampBox.addClass('stamp-box');
  stampBox.parent(panel);

  stampProgressLabel = createDiv('集章進度：0 / 5');
  stampProgressLabel.addClass('stamp-label');
  stampProgressLabel.parent(stampBox);

  const dotsRow = createDiv('');
  dotsRow.addClass('dots-row');
  dotsRow.parent(stampBox);

  stampDotElements = [];
  for (let i = 0; i < 5; i++) {
    const dot = createDiv(String(i + 1));
    dot.addClass('stamp-dot');
    dot.parent(dotsRow);
    stampDotElements.push(dot);
  }

  const title = createDiv('角色與場景設定');
  title.addClass('panel-title');
  title.parent(panel);

  const nameRow = createDiv('');
  nameRow.addClass('ui-row');
  nameRow.parent(panel);
  createSpan('玩家名稱：').parent(nameRow);

  uiNameInput = createInput('冒險家');
  uiNameInput.attribute('placeholder', '請輸入玩家名稱');
  uiNameInput.attribute('maxlength', '12');
  uiNameInput.addClass('ui-input');
  uiNameInput.parent(nameRow);
  uiNameInput.input(function () {
    updatePlayerName(uiNameInput.value());
  });

  const bgRow = createDiv('');
  bgRow.addClass('ui-row');
  bgRow.parent(panel);
  createSpan('背景顏色：').parent(bgRow);

  const bgSelect = createSelect();
  bgSelect.option('白天', 'day');
  bgSelect.option('晚霞', 'sunset');
  bgSelect.option('夜晚', 'night');
  bgSelect.selected('day');
  bgSelect.addClass('ui-select');
  bgSelect.parent(bgRow);
  bgSelect.changed(function () {
    updateSceneBackground(bgSelect.value());
  });

  const hatRow = createDiv('');
  hatRow.addClass('ui-row');
  hatRow.parent(panel);
  createSpan('選擇帽子：').parent(hatRow);

  const hatSelect = createSelect();
  hatSelect.option('無帽子', 'none');
  hatSelect.option('探險帽', 'explorer');
  hatSelect.option('鴨舌帽', 'cap');
  hatSelect.option('派對尖帽', 'party');
  hatSelect.option('小皇冠', 'crown');
  hatSelect.selected('explorer');
  hatSelect.addClass('ui-select');
  hatSelect.parent(hatRow);
  hatSelect.changed(function () {
    updatePlayerCustomization({ hat: hatSelect.value() });
  });

  const shirtRow = createDiv('');
  shirtRow.addClass('ui-row');
  shirtRow.parent(panel);
  createSpan('上衣顏色：').parent(shirtRow);

  const shirtPicker = createColorPicker('#ff9f1c');
  shirtPicker.addClass('ui-picker');
  shirtPicker.parent(shirtRow);
  shirtPicker.input(function () {
    updatePlayerCustomization({ shirtColor: shirtPicker.value() });
  });

  const hairRow = createDiv('');
  hairRow.addClass('ui-row');
  hairRow.parent(panel);
  createSpan('頭髮顏色：').parent(hairRow);

  const hairPicker = createColorPicker('#4a2c18');
  hairPicker.addClass('ui-picker');
  hairPicker.parent(hairRow);
  hairPicker.input(function () {
    updatePlayerCustomization({ hairColor: hairPicker.value() });
  });

  const backpackCheck = createCheckbox(' 背背包', true);
  backpackCheck.addClass('ui-check');
  backpackCheck.parent(panel);
  backpackCheck.changed(function () {
    updatePlayerCustomization({ backpack: backpackCheck.checked() });
  });

  const glassesCheck = createCheckbox(' 戴眼鏡', false);
  glassesCheck.addClass('ui-check');
  glassesCheck.parent(panel);
  glassesCheck.changed(function () {
    updatePlayerCustomization({ glasses: glassesCheck.checked() });
  });

  const petCheck = createCheckbox(' 帶寵物（隨行小狗）', true);
  petCheck.addClass('ui-check');
  petCheck.parent(panel);
  petCheck.changed(function () {
    updatePlayerCustomization({ pet: petCheck.checked() });
  });

  const helpBox = createDiv('WASD/方向鍵：移動｜滾輪：縮放<br>鼠標上下：0°~15°視角｜右鍵長按：拖拽<br>C 鍵：切換攝影機｜1~6 鍵：測試答題');
  helpBox.addClass('help-box');
  helpBox.parent(panel);
}

// 即時更新左上角集章進度文字與五顆紅綠指示圓點狀態，並廣播集章通知
function updateStampProgressUI(collectedCount, totalCount) {
  if (!stampProgressLabel) return;
  if (collectedCount >= totalCount) {
    stampProgressLabel.html('集章進度：' + collectedCount + ' / ' + totalCount + '（全部完成！）');
    stampProgressLabel.style('color', '#15803d');
  } else {
    stampProgressLabel.html('集章進度：' + collectedCount + ' / ' + totalCount);
    stampProgressLabel.style('color', '#0f172a');
  }

  stampPoints.forEach((sp, idx) => {
    const dot = stampDotElements[idx];
    if (dot) {
      dot.style('background', sp.collected ? '#22c55e' : '#ef4444');
      dot.style('transform', sp.collected ? 'scale(1.08)' : 'scale(1.0)');
    }
  });

  // 集到印章時透過 MP.send 通知全班
  if (multiState.joined && collectedCount > 0) {
    MP.send('stamp', { nickname: multiState.nickname, count: collectedCount });
  }
}

// ============================================================================
// 攝影機、滑鼠與鍵盤控制
// ============================================================================
function updateCameraPosition() {
  if (!player) return;
  let targetX = player.position.x + cameraPanOffset.x;
  let targetY = player.position.y;
  let targetZ = player.position.z + cameraPanOffset.z;

  let offsetVec = new THREE.Vector3(30, 30, 30);
  let rightAxis = new THREE.Vector3(1, 0, -1).normalize();
  offsetVec.applyAxisAngle(rightAxis, THREE.MathUtils.degToRad(cameraTiltDeg));

  let camX = targetX + offsetVec.x;
  let camY = targetY + offsetVec.y;
  let camZ = targetZ + offsetVec.z;

  let aspect = windowWidth / windowHeight;
  let dist = offsetVec.length();

  perspCamera.position.set(camX, camY, camZ);
  perspCamera.lookAt(targetX, targetY, targetZ);
  perspCamera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(viewSize / dist));
  perspCamera.aspect = aspect;
  perspCamera.updateProjectionMatrix();

  orthoCamera.position.set(camX, camY, camZ);
  orthoCamera.lookAt(targetX, targetY, targetZ);
  orthoCamera.left = -viewSize * aspect;
  orthoCamera.right = viewSize * aspect;
  orthoCamera.top = viewSize;
  orthoCamera.bottom = -viewSize;
  orthoCamera.updateProjectionMatrix();
}

function mouseMoved() {
  cameraTiltDeg = map(constrain(mouseY, 0, height), 0, height, 0, 15);
}

function mousePressed() {
  if (mouseButton === RIGHT) {
    isRightDragging = true;
    prevMouseX = mouseX;
    prevMouseY = mouseY;
  }
}

function mouseDragged() {
  if (isRightDragging) {
    let dx = mouseX - prevMouseX;
    let dy = mouseY - prevMouseY;
    let panSpeed = viewSize * 0.0028;

    let rightMoveX = -dx * panSpeed * 0.707;
    let rightMoveZ = dx * panSpeed * 0.707;
    let downMoveX = -dy * panSpeed * 0.707;
    let downMoveZ = -dy * panSpeed * 0.707;

    cameraPanOffset.x = constrain(cameraPanOffset.x + rightMoveX + downMoveX, -24, 24);
    cameraPanOffset.z = constrain(cameraPanOffset.z + rightMoveZ + downMoveZ, -24, 24);

    prevMouseX = mouseX;
    prevMouseY = mouseY;
  } else {
    cameraTiltDeg = map(constrain(mouseY, 0, height), 0, height, 0, 15);
  }
}

function mouseReleased() {
  if (mouseButton === RIGHT) {
    isRightDragging = false;
  }
}

function mouseWheel(event) {
  viewSize += event.delta * 0.015;
  viewSize = constrain(viewSize, 7, 55);
  updateCameraPosition();
  return false;
}

function keyPressed() {
  // 若玩家正在任何輸入框內打字（如名稱或聊天室），不觸發快捷鍵
  if (document.activeElement && document.activeElement.tagName === 'INPUT') {
    return;
  }
  if (key === 'c' || key === 'C') {
    activeCamera = (activeCamera === perspCamera) ? orthoCamera : perspCamera;
    updateCameraPosition();
  }
  // 按數字鍵 1~6 觸發答對進度回報（呼叫 MP.progress）
  if (key >= '1' && key <= '6') {
    const qIndex = parseInt(key, 10) - 1;
    window.submitQuizAnswer(qIndex, true);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  renderer.setSize(windowWidth, windowHeight);
  updateCameraPosition();
}