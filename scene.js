// 老師的全班共用多人連線伺服器位址
const SERVER_URL = 'https://cfchen58.synology.me:3443';

// 定義三個方形平台頂部甲板的統一高度座標，方便橋樑、玩家、動物、集章點與路人對齊移動
const DECK_Y = 1.4;
// 宣告儲存玩家關節、材質、名牌精靈與可客製化配件參考的全域物件
let playerRig = {};
// 宣告跟隨玩家的隨行小寵物 3D 群組物件
let companionPet;
// 宣告儲存隨行小寵物肢體與尾巴關節參考的物件
let companionParts = {};

// 建構相容於 Three.js r128 的膠囊幾何體（兩端為半球、中間為圓柱的旋轉體）
function createCapsuleGeometry(radius, length, capSegments, radialSegments) {
  // 建立儲存二維輪廓頂點的陣列
  const points = [];
  // 計算中間圓柱部分的半長
  const halfLen = length / 2;
  // 逐一產生從底部極點經過下半球、圓柱側邊到上半球頂點的輪廓座標
  for (let i = 0; i <= capSegments * 2; i++) {
    // 計算目前在半球上的角度（從 -PI/2 到 +PI/2）
    const theta = -Math.PI / 2 + (i / (capSegments * 2)) * Math.PI;
    // 計算該角度對應的水平半徑寬度（確保大於等於 0 避免法線翻轉）
    const r = Math.max(0.0001, Math.cos(theta) * radius);
    // 計算該角度對應的垂直高度（上半球加上 halfLen，下半球減去 halfLen）
    const y = Math.sin(theta) * radius + (i < capSegments ? -halfLen : halfLen);
    // 當走到赤道位置（i === capSegments）時插入上下兩個端點形成中間圓柱壁
    if (i === capSegments) {
      // 插入下半球與圓柱交接處的端點
      points.push(new THREE.Vector2(radius, -halfLen));
      // 插入上半球與圓柱交接處的端點
      points.push(new THREE.Vector2(radius, halfLen));
    // 否則直接加入半球弧線上的頂點
    } else {
      // 將二維輪廓點加入陣列
      points.push(new THREE.Vector2(r, y));
    // 結束赤道端點插入判斷
    }
  // 結束輪廓點產生迴圈
  }
  // 使用 LatheGeometry 將二維膠囊輪廓繞 Y 軸旋轉 360 度生成完整 3D 膠囊幾何
  return new THREE.LatheGeometry(points, radialSegments);
// 結束 createCapsuleGeometry 函式
}

// 初始化整個 3D 場景內的所有燈光、水面、平台、橋樑、集章點、裝飾物、路人、動物與玩家
function initSceneObjects() {
  // 建立場景中的環境光與跟隨玩家的太陽方向光（含柔和陰影設定）
  setupLights();
  // 套用預設的白天背景顏色 (#ACD6FF)
  updateSceneBackground('day');
  // 建立淡藍色水面
  createWater();

  // 建立第一座方形平台（位於左後方，中心 X=-9, Z=-4，寬 12、深 12）
  createPlatform(-9, -4, 12, 12);
  // 建立第二座方形平台（位於右後方，中心 X=7, Z=-4，寬 12、深 12）
  createPlatform(7, -4, 12, 12);
  // 建立第三座方形平台（位於右前方，中心 X=7, Z=11，寬 11、深 10）
  createPlatform(7, 11, 11, 10);

  // 建立第一座帶黃色欄杆的橋樑，沿 X 軸連接第一座與第二座平台
  createBridge(-1, -4, 4.4, 3.6, 'x');
  // 建立第二座帶黃色欄杆的橋樑，沿 Z 軸連接第二座與第三座平台
  createBridge(7, 4, 3.6, 4.4, 'z');

  // 建立第 1 個集章點（位於第一座平台西側廣場，初始為紅色）
  createStampPoint(-11.5, -5.0);
  // 建立第 2 個集章點（位於第一座平台東側靠近第一座橋樑入口，初始為紅色）
  createStampPoint(-5.2, -2.2);
  // 建立第 3 個集章點（位於第二座平台北側中央空地，初始為紅色）
  createStampPoint(6.5, -7.5);
  // 建立第 4 個集章點（位於第三座平台廣場正中央，初始為紅色）
  createStampPoint(7.0, 11.2);
  // 建立第 5 個集章點（位於第三座平台南側兩棵樹之間，初始為紅色）
  createStampPoint(6.8, 14.2);

  // 在第一座平台西北側放置綠色多面體樹
  createTree(-13.0, -8.0, false);
  // 在第一座平台東北側放置紫色多面體樹
  createTree(-6.0, -8.2, true);
  // 在第一座平台西南側放置紫色多面體樹
  createTree(-13.2, -0.5, true);
  // 在第一座平台東南側放置綠色多面體樹
  createTree(-6.5, 0.2, false);

  // 在第二座平台西北側放置綠色多面體樹
  createTree(3.0, -8.2, false);
  // 在第二座平台東北側放置紫色多面體樹
  createTree(11.0, -8.0, true);
  // 在第二座平台東南側放置綠色多面體樹
  createTree(11.2, -0.5, false);

  // 在第三座平台西北側放置紫色多面體樹
  createTree(3.2, 8.2, true);
  // 在第三座平台東北側放置綠色多面體樹
  createTree(10.8, 8.5, false);
  // 在第三座平台西南側放置綠色多面體樹
  createTree(3.5, 14.2, false);
  // 在第三座平台東南側放置紫色多面體樹
  createTree(10.5, 14.0, true);

  // 在第一座平台上放置一張朝向廣場中央的低多邊形長椅
  createBench(-10.5, -1.2, 0);
  // 在第二座平台上放置一張朝向左側走道的低多邊形長椅
  createBench(9.8, -6.5, -Math.PI / 2);
  // 在第三座平台上放置一張朝向右側走道的低多邊形長椅
  createBench(4.0, 11.5, Math.PI / 2);

  // 在第一座平台靠近第一座橋樑入口處設置路燈
  createStreetLamp(-3.8, -6.0);
  // 在第二座平台靠近第一座橋樑出口處設置路燈
  createStreetLamp(1.8, -2.0);
  // 在第二座平台靠近第二座橋樑入口處設置路燈
  createStreetLamp(5.0, 1.3);
  // 在第三座平台靠近第二座橋樑出口處設置路燈
  createStreetLamp(9.0, 6.7);
  // 在第三座平台東南側角落設置路燈
  createStreetLamp(11.2, 12.0);

  // 建立第一位穿紅色上衣、騎黃色腳踏車的路人，在三座平台與兩座橋樑間往返騎行
  createCyclist(
    [
      // 起點：第一座平台西側
      new THREE.Vector3(-12.0, DECK_Y, -4.6),
      // 途經點：跨越第一座橋樑到達第二座平台
      new THREE.Vector3(7.6, DECK_Y, -4.6),
      // 途經點：轉向南方跨越第二座橋樑到達第三座平台
      new THREE.Vector3(7.6, DECK_Y, 13.5),
      // 折返點：切換至對向車道準備北返
      new THREE.Vector3(6.4, DECK_Y, 13.5),
      // 途經點：向北跨越第二座橋樑回到第二座平台
      new THREE.Vector3(6.4, DECK_Y, -3.4),
      // 終點：向西跨越第一座橋樑回到第一座平台並循環
      new THREE.Vector3(-12.0, DECK_Y, -3.4)
    ],
    // 設定騎乘移動速度
    0.075,
    // 設定騎士上衣為亮紅色
    0xe74c3c,
    // 設定腳踏車車架為亮黃色
    0xf1c40f
  );

  // 建立第二位穿藍色上衣、騎橘色腳踏車的路人，從第三座平台出發前往第一座平台
  createCyclist(
    [
      // 起點：第三座平台南側
      new THREE.Vector3(6.4, DECK_Y, 12.5),
      // 途經點：向北跨越第二座橋樑至第二座平台
      new THREE.Vector3(6.4, DECK_Y, -3.4),
      // 途經點：向西跨越第一座橋樑至第一座平台
      new THREE.Vector3(-11.5, DECK_Y, -3.4),
      // 折返點：切換至對向車道準備返回
      new THREE.Vector3(-11.5, DECK_Y, -4.6),
      // 途經點：向東跨越第一座橋樑至第二座平台
      new THREE.Vector3(7.6, DECK_Y, -4.6),
      // 終點：向南跨越第二座橋樑回到第三座平台並循環
      new THREE.Vector3(7.6, DECK_Y, 12.5)
    ],
    // 設定騎乘移動速度
    0.068,
    // 設定騎士上衣為天藍色
    0x3498db,
    // 設定腳踏車車架為活力橘色
    0xe67e22
  );

  // 建立第一位走路路人（1:1.5 頭身比膠囊人），在第一與第二座平台間來回散步
  createPedestrian(
    [
      // 起點：第一座平台北側
      new THREE.Vector3(-9.5, DECK_Y, -6.5),
      // 途經點：前往第一座橋樑西側入口
      new THREE.Vector3(-4.5, DECK_Y, -3.2),
      // 途經點：走過第一座橋樑到達第二座平台西側
      new THREE.Vector3(3.5, DECK_Y, -3.2),
      // 終點：走到第二座平台北側後原路折返
      new THREE.Vector3(5.5, DECK_Y, -6.5)
    ],
    // 設定步行速度
    0.032,
    // 設定上衣顏色為湖水綠
    0x1abc9c,
    // 設定頭髮顏色為深棕色
    0x3e2723
  );

  // 建立第二位走路路人（1:1.5 頭身比膠囊人），在第二與第三座平台間來回散步
  createPedestrian(
    [
      // 起點：第二座平台東側
      new THREE.Vector3(9.5, DECK_Y, -2.5),
      // 途經點：前往第二座橋樑北側入口
      new THREE.Vector3(6.1, DECK_Y, 1.5),
      // 途經點：走過第二座橋樑到達第三座平台北側
      new THREE.Vector3(6.1, DECK_Y, 8.5),
      // 終點：走到第三座平台東側後原路折返
      new THREE.Vector3(9.2, DECK_Y, 12.5)
    ],
    // 設定步行速度
    0.03,
    // 設定上衣顏色為珊瑚粉紅
    0xff7675,
    // 設定頭髮顏色為暖金色
    0xd4a359
  );

  // 建立場景中第 1 隻小狗（金黃色小狗），在第一座與第二座平台間輕快奔跑
  createDog(
    [
      // 起點：第一座平台中央偏南
      new THREE.Vector3(-8.5, DECK_Y, -2.2),
      // 途經點：經過第一座橋樑南側
      new THREE.Vector3(-1.0, DECK_Y, -3.0),
      // 終點：到達第二座平台西南側後折返
      new THREE.Vector3(4.5, DECK_Y, -2.2)
    ],
    // 設定小狗移動速度
    0.042,
    // 設定毛色為暖金黃色
    0xf4a261,
    // 設定垂耳顏色為焦糖棕色
    0xb5651d
  );

  // 建立場景中第 2 隻小狗（奶油白小狗），在第二座與第三座平台間往返散步
  createDog(
    [
      // 起點：第二座平台中央偏東
      new THREE.Vector3(8.5, DECK_Y, -1.5),
      // 途經點：經過第二座橋樑
      new THREE.Vector3(7.2, DECK_Y, 4.0),
      // 終點：到達第三座平台中央後折返
      new THREE.Vector3(8.2, DECK_Y, 10.5)
    ],
    // 設定小狗移動速度
    0.038,
    // 設定毛色為奶油白色
    0xf8f9fa,
    // 設定垂耳顏色為淺可可色
    0x8d6e63
  );

  // 建立場景中第 3 隻小狗（可可棕小狗），在第一座平台公園長椅旁巡迴散步
  createDog(
    [
      // 第一個路徑點：第一座平台西南角
      new THREE.Vector3(-11.5, DECK_Y, -2.8),
      // 第二個路徑點：第一座平台東南角
      new THREE.Vector3(-7.2, DECK_Y, -2.8),
      // 第三個路徑點：第一座平台東北角
      new THREE.Vector3(-7.2, DECK_Y, -6.8),
      // 第四個路徑點：第一座平台西北角
      new THREE.Vector3(-11.5, DECK_Y, -6.8)
    ],
    // 設定小狗移動速度
    0.035,
    // 設定毛色為可可深棕色
    0x8d5524,
    // 設定垂耳顏色為深炭棕色
    0x4e342e
  );

  // 建立場景中第 1 隻小貓（橘白虎斑小貓），在第二座平台悠閒踱步
  createCat(
    [
      // 起點：第二座平台北側樹下
      new THREE.Vector3(4.2, DECK_Y, -7.2),
      // 途經點：第二座平台東側長椅旁
      new THREE.Vector3(8.8, DECK_Y, -6.2),
      // 終點：第二座平台東南側後折返
      new THREE.Vector3(9.5, DECK_Y, -1.8)
    ],
    // 設定小貓優雅步行速度
    0.026,
    // 設定毛色為亮橘色
    0xff9f43,
    // 設定耳朵與尾巴尖端為奶油白色
    0xfff3e0
  );

  // 建立場景中第 2 隻小貓（黑底白襪賓士小貓），在第三座平台散步
  createCat(
    [
      // 起點：第三座平台西側長椅旁
      new THREE.Vector3(4.8, DECK_Y, 9.5),
      // 途經點：第三座平台中央
      new THREE.Vector3(7.2, DECK_Y, 11.8),
      // 終點：第三座平台東南側紫樹旁後折返
      new THREE.Vector3(9.6, DECK_Y, 13.0)
    ],
    // 設定小貓優雅步行速度
    0.025,
    // 設定毛色為深炭黑色
    0x2f3542,
    // 設定耳朵內側與鼻吻為雪白色
    0xf1f2f6
  );

  // 建立可由玩家控制且可透過左上角介面客製化的 1:1.5 頭身比膠囊角色
  createPlayer(7.0, -4.0);
  // 建立跟隨在玩家身旁的隨行小寵物
  createCompanionPet(6.1, -4.6);

  // 遍歷場景中所有 3D 網格物件，確保每一個物體都設定 castShadow = true 與 receiveShadow = true
  enableAllShadows();
// 結束 initSceneObjects 函式
}

// 在平台甲板上建立單個集章點（初始為紅色，玩家走到後變為綠色）
function createStampPoint(x, z) {
  // 建立集章點群組容器
  const group = new THREE.Group();
  // 將集章點放置於平台甲板表面座標上
  group.position.set(x, DECK_Y, z);

  // 建立集章點底部圓盤材質（初始為亮紅色）
  const baseMat = new THREE.MeshStandardMaterial({
    // 設定初始基礎色為亮紅色
    color: 0xef4444,
    // 設定紅色微弱自發光使其清晰好找
    emissive: 0x991b1b,
    // 設定自發光強度
    emissiveIntensity: 0.45,
    // 設定表面粗糙度
    roughness: 0.45
  // 結束底座材質設定
  });

  // 建立集章點外圈光環材質（初始為鮮紅色）
  const ringMat = new THREE.MeshStandardMaterial({
    // 設定初始光環顏色為紅色
    color: 0xf87171,
    // 設定自發光顏色為紅色
    emissive: 0xdc2626,
    // 設定自發光強度
    emissiveIntensity: 0.65,
    // 設定表面粗糙度
    roughness: 0.35
  // 結束光環材質設定
  });

  // 建立集章點上方懸浮結晶材質（初始為紅寶石色）
  const crystalMat = new THREE.MeshStandardMaterial({
    // 設定初始結晶顏色為亮紅色
    color: 0xff3b30,
    // 設定自發光顏色為紅色
    emissive: 0xb91c1c,
    // 設定自發光強度
    emissiveIntensity: 0.75,
    // 設定粗糙度
    roughness: 0.25,
    // 啟用平面著色展現低多邊形多面切角光澤
    flatShading: true
  // 結束結晶材質設定
  });

  // 建立貼合地面的圓柱底座幾何（半徑 0.72、高度 0.08、20 邊形）
  const baseGeo = new THREE.CylinderGeometry(0.72, 0.78, 0.08, 20);
  // 建立底座網格物件
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  // 設定底座高度使底部剛好貼齊甲板表面
  baseMesh.position.y = 0.04;
  // 將底座加入集章點群組
  group.add(baseMesh);

  // 建立底座外圍立體圓環幾何（TorusGeometry）
  const ringGeo = new THREE.TorusGeometry(0.74, 0.045, 8, 24);
  // 建立外環網格物件
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  // 繞 X 軸旋轉 90 度使其水平平躺於地面
  ringMesh.rotation.x = Math.PI / 2;
  // 設定外環離地高度
  ringMesh.position.y = 0.06;
  // 將外環加入集章點群組
  group.add(ringMesh);

  // 建立懸浮在集章點上方的低多邊形正八面體印章結晶幾何
  const crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
  // 建立懸浮結晶網格物件
  const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
  // 設定懸浮結晶初始高度
  crystalMesh.position.y = 0.95;
  // 將懸浮結晶加入集章點群組
  group.add(crystalMesh);

  // 將組裝完成的集章點加入 3D 場景中
  scene.add(group);

  // 將集章點資料物件推入全域 stampPoints 陣列供每幀碰撞偵測與動畫更新
  stampPoints.push({
    // 儲存集章點群組物件
    group: group,
    // 儲存懸浮結晶網格供旋轉與上下漂浮動畫使用
    crystalMesh: crystalMesh,
    // 儲存底座材質供變色使用
    baseMat: baseMat,
    // 儲存外環材質供變色使用
    ringMat: ringMat,
    // 儲存結晶材質供變色使用
    crystalMat: crystalMat,
    // 記錄該集章點是否已被玩家收集（初始為 false 未收集）
    collected: false,
    // 初始化上下漂浮動畫相位計時器
    phase: Math.random() * Math.PI * 2,
    // 初始化變色瞬間的彈跳縮放動畫計時器
    popTimer: 0
  // 結束集章點資料物件註冊
  });
// 結束 createStampPoint 函式
}

// 每幀更新五個集章點的旋轉漂浮動畫，並偵測玩家是否走到集章點將其從紅色變綠色
function updateStampPoints() {
  // 若玩家尚未建立完成則直接返回
  if (!player) return;
  // 初始化目前已收集的集章點數量計數器
  let collectedCount = 0;
  // 記錄本幀是否有新集章點被觸發變色
  let hasNewlyCollected = false;

  // 逐一走訪場景中的五個集章點
  stampPoints.forEach((sp) => {
    // 推進漂浮動畫計時器
    sp.phase += 0.05;
    // 讓懸浮結晶繞 Y 軸持續旋轉
    sp.crystalMesh.rotation.y += 0.035;
    // 讓懸浮結晶隨正弦波上下輕盈漂浮
    sp.crystalMesh.position.y = 0.95 + Math.sin(sp.phase) * 0.12;

    // 若處於變色瞬間的彈跳縮放動畫期間，計算平滑回彈縮放比例
    if (sp.popTimer > 0) {
      // 遞減彈跳動畫計時器
      sp.popTimer = Math.max(0, sp.popTimer - 0.06);
      // 計算正弦彈跳放大係數
      const bounceScale = 1 + Math.sin(sp.popTimer * Math.PI) * 0.45;
      // 套用彈跳縮放比例至懸浮結晶
      sp.crystalMesh.scale.set(bounceScale, bounceScale, bounceScale);
    // 結束彈跳縮放動畫判斷
    }

    // 若此集章點尚未被收集，檢查玩家與集章點中心之間的水平直線距離
    if (!sp.collected) {
      // 計算玩家與集章點在 X 軸上的距離差
      const dx = player.position.x - sp.group.position.x;
      // 計算玩家與集章點在 Z 軸上的距離差
      const dz = player.position.z - sp.group.position.z;
      // 計算平面直線距離
      const dist = Math.hypot(dx, dz);

      // 若玩家走進集章點半徑 1.15 單位範圍內，觸發集章成功
      if (dist < 1.15) {
        // 標記此集章點為已收集狀態
        sp.collected = true;
        // 啟動變色彈跳回饋計時器
        sp.popTimer = 1.0;
        // 標記本幀有新集章紀錄需更新介面
        hasNewlyCollected = true;

        // 將底部圓盤顏色從紅色變更為鮮明綠色
        sp.baseMat.color.setHex(0x22c55e);
        // 將底部圓盤自發光調整為翠綠色
        sp.baseMat.emissive.setHex(0x15803d);

        // 將外圈光環顏色從紅色變更為亮綠色
        sp.ringMat.color.setHex(0x4ade80);
        // 將外圈光環自發光調整為翠綠色
        sp.ringMat.emissive.setHex(0x16a34a);

        // 將懸浮結晶顏色從紅色變更為翡翠綠色
        sp.crystalMat.color.setHex(0x10b981);
        // 將懸浮結晶自發光調整為亮綠色
        sp.crystalMat.emissive.setHex(0x059669);
      // 結束距離碰觸判斷
      }
    // 結束未收集狀態檢查
    }

    // 累計目前已收集的集章點總數
    if (sp.collected) {
      // 集章計數加 1
      collectedCount++;
    // 結束累計計數判斷
    }
  // 結束五個集章點遍歷迴圈
  });

  // 若本幀有新的集章點從紅色變成綠色，立即更新左上角集章進度介面
  if (hasNewlyCollected) {
    // 呼叫 sketch.js 的進度介面更新函式
    updateStampProgressUI(collectedCount, stampPoints.length);
  // 結束介面更新判斷
  }
// 結束 updateStampPoints 函式
}

// 動態繪製晚霞漸層貼圖（上方 #FFD2D2 漸變至下方 #CECEFF）
function createSunsetGradientTexture() {
  // 建立一個高解析度的垂直漸層離屏 Canvas 畫布
  const canvas = document.createElement('canvas');
  // 設定畫布寬度為 32 像素
  canvas.width = 32;
  // 設定畫布高度為 512 像素以確保漸層過渡平滑無色帶
  canvas.height = 512;
  // 取得 2D 繪圖上下文物件
  const ctx = canvas.getContext('2d');

  // 建立從畫布最上方 (0, 0) 到最下方 (0, 512) 的線性漸層物件
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  // 設定漸層最上方顏色為柔和粉橘晚霞色 #FFD2D2
  gradient.addColorStop(0, '#FFD2D2');
  // 設定漸層最下方顏色為淡紫羅蘭晚霞色 #CECEFF
  gradient.addColorStop(1, '#CECEFF');

  // 將線性漸層設為畫布填色樣式
  ctx.fillStyle = gradient;
  // 填滿整個漸層畫布
  ctx.fillRect(0, 0, 32, 512);

  // 將漸層畫布轉換為 Three.js 紋理貼圖並回傳
  return new THREE.CanvasTexture(canvas);
// 結束 createSunsetGradientTexture 函式
}

// 依據玩家在介面選擇的背景模式（白天 / 晚霞 / 夜晚）更新場景背景與氛圍
function updateSceneBackground(mode) {
  // 若場景尚未建立完成則直接返回
  if (!scene) return;
  // 判斷是否選擇「白天」模式
  if (mode === 'day') {
    // 將背景設為明亮晴朗的淺藍色 #ACD6FF
    scene.background = new THREE.Color('#ACD6FF');
    // 同步將遠景霧氣顏色調整為 #ACD6FF
    if (scene.fog) scene.fog.color.set('#ACD6FF');
    // 將太陽光調回明亮暖白色
    if (sunLight) {
      // 設定白天太陽光顏色
      sunLight.color.set('#fff9e6');
      // 設定白天太陽光強度
      sunLight.intensity = 0.95;
    // 結束太陽光調整
    }
    // 設定白天環境光強度
    if (hemiLight) hemiLight.intensity = 0.65;
  // 判斷是否選擇「晚霞」模式
  } else if (mode === 'sunset') {
    // 將背景設為上方 #FFD2D2 與下方 #CECEFF 的漸層貼圖
    scene.background = createSunsetGradientTexture();
    // 同步將遠景霧氣調整為晚霞中間融合色 #E6D0E8
    if (scene.fog) scene.fog.color.set('#E6D0E8');
    // 將太陽光調為溫暖夕陽粉橘色調
    if (sunLight) {
      // 設定晚霞陽光色溫
      sunLight.color.set('#ffd6c9');
      // 設定晚霞陽光強度
      sunLight.intensity = 0.85;
    // 結束太陽光調整
    }
    // 設定晚霞環境光強度
    if (hemiLight) hemiLight.intensity = 0.60;
  // 判斷是否選擇「夜晚」模式
  } else if (mode === 'night') {
    // 將背景設為靜謐深藍紫色 #484891
    scene.background = new THREE.Color('#484891');
    // 同步將遠景霧氣顏色調整為 #484891
    if (scene.fog) scene.fog.color.set('#484891');
    // 將方向光調為柔和清冷的月白色
    if (sunLight) {
      // 設定夜晚月光色溫
      sunLight.color.set('#cbd5ff');
      // 設定夜晚月光強度
      sunLight.intensity = 0.68;
    // 結束方向光調整
    }
    // 設定夜晚環境光強度以維持場景清晰可視度
    if (hemiLight) hemiLight.intensity = 0.55;
  // 結束背景模式判斷條件式
  }
// 結束 updateSceneBackground 函式
}

// 遍歷場內所有網格物件並強制啟用投射與接收陰影屬性
function enableAllShadows() {
  // 走訪 scene 中的每一個子節點物件
  scene.traverse((obj) => {
    // 判斷該節點是否為網格（Mesh）物件
    if (obj.isMesh) {
      // 設定該物體會投射陰影
      obj.castShadow = true;
      // 設定該物體會接收其他物體的陰影
      obj.receiveShadow = true;
    // 結束網格類型判斷
    }
  // 結束遍歷回呼函式
  });
// 結束 enableAllShadows 函式
}

// 設定場景的半球環境光與可跟隨玩家移動的太陽方向光
function setupLights() {
  // 建立半球光（天空光為純白、水面反射光為淡藍、強度 0.65）並存於全域變數 hemiLight
  hemiLight = new THREE.HemisphereLight(0xffffff, 0x90caf9, 0.65);
  // 設定半球光位於場景正上方
  hemiLight.position.set(0, 35, 0);
  // 將半球光加入場景中
  scene.add(hemiLight);

  // 建立模擬太陽光的方向光（暖白色光線、強度 0.95）並指派給全域變數 sunLight
  sunLight = new THREE.DirectionalLight(0xfff9e6, 0.95);
  // 設定太陽光初始空間座標
  sunLight.position.set(-12, 32, 14);
  // 開啟太陽光的動態陰影投射功能
  sunLight.castShadow = true;
  // 設定陰影貼圖寬度解析度為 2048，讓陰影邊緣細膩柔和
  sunLight.shadow.mapSize.width = 2048;
  // 設定陰影貼圖高度解析度為 2048
  sunLight.shadow.mapSize.height = 2048;
  // 設定陰影攝影機的近裁剪面距離
  sunLight.shadow.camera.near = 1;
  // 設定陰影攝影機的遠裁剪面距離
  sunLight.shadow.camera.far = 120;
  // 設定正交陰影攝影機的左側涵蓋範圍（以玩家為中心向外延伸 35 單位）
  sunLight.shadow.camera.left = -35;
  // 設定正交陰影攝影機的右側涵蓋範圍
  sunLight.shadow.camera.right = 35;
  // 設定正交陰影攝影機的頂部涵蓋範圍
  sunLight.shadow.camera.top = 35;
  // 設定正交陰影攝影機的底部涵蓋範圍
  sunLight.shadow.camera.bottom = -35;
  // 設定微小的陰影深度偏移以消除表面陰影條紋瑕疵
  sunLight.shadow.bias = -0.0005;
  // 將太陽方向光加入場景中
  scene.add(sunLight);
  // 將太陽方向光的目標點物件加入場景，使目標點座標更新時能即時生效
  scene.add(sunLight.target);
// 結束 setupLights 函式
}

// 每幀更新太陽位置使其跟著玩家移動，確保影子範圍始終包覆玩家周圍不被切掉
function updateSunPosition() {
  // 若太陽光或玩家尚未建立完成則先返回
  if (!sunLight || !player) return;
  // 讓太陽位置永遠保持在玩家位置 + (-18, 30, 18) 的固定相對方位
  sunLight.position.set(player.position.x - 18, player.position.y + 30, player.position.z + 18);
  // 將太陽光照目標點同步對準玩家目前的座標位置
  sunLight.target.position.copy(player.position);
  // 立即更新目標點的世界座標矩陣，確保陰影視錐體精準跟隨玩家
  sunLight.target.updateMatrixWorld();
// 結束 updateSunPosition 函式
}

// 建構頭身比例為 1:1.5 的膠囊關節人形骨架（頭部球體直徑 0.60、身體與四肢總高 0.90）
function buildCapsuleCharacterRig(shirtColor, hairColor) {
  // 建立角色總群組容器
  const rootGroup = new THREE.Group();

  // 建立皮膚色標準材質
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdbac, roughness: 0.68 });
  // 建立上衣標準材質（可透過介面動態修改顏色）
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
  // 建立頭髮標準材質（可透過介面動態修改顏色）
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.75 });
  // 建立深色長褲標準材質
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2b3a4a, roughness: 0.75 });
  // 建立眼睛深黑色標準材質
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });

  // 建立球體頭部幾何（半徑 0.30，直徑 0.60，佔整體高度 1 份比例）
  const headGeo = new THREE.SphereGeometry(0.30, 18, 16);
  // 建立頭部網格物件
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  // 設定頭部球心位於 Y = 1.20（使頭部範圍為 Y = 0.90 至 1.50，高度 0.60）
  headMesh.position.y = 1.20;
  // 將頭部加入角色總群組
  rootGroup.add(headMesh);

  // 建立左眼小球體幾何
  const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
  // 建立左眼網格
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  // 設定左眼位於臉部前方偏左位置
  leftEye.position.set(-0.095, 1.21, 0.275);
  // 將左眼加入角色總群組
  rootGroup.add(leftEye);

  // 建立右眼網格
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  // 設定右眼位於臉部前方偏右位置
  rightEye.position.set(0.095, 1.21, 0.275);
  // 將右眼加入角色總群組
  rootGroup.add(rightEye);

  // 建立頭髮群組容器方便與頭部對齊
  const hairGroup = new THREE.Group();
  // 設定頭髮群組中心與頭球中心一致
  hairGroup.position.set(0, 1.20, 0);

  // 建立包覆頭頂與後腦勺的半球形髮帽幾何（略大於頭球半徑 0.312）
  const hairCapGeo = new THREE.SphereGeometry(0.312, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
  // 建立髮帽網格
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  // 讓髮帽略微向後傾斜以露出可愛臉龐與額頭
  hairCap.rotation.x = -0.32;
  // 將髮帽加入頭髮群組
  hairGroup.add(hairCap);

  // 建立前額瀏海膠囊幾何
  const bangsGeo = createCapsuleGeometry(0.075, 0.24, 6, 10);
  // 建立前額瀏海網格
  const bangs = new THREE.Mesh(bangsGeo, hairMat);
  // 旋轉瀏海使其橫向貼合額頭上方
  bangs.rotation.z = Math.PI / 2;
  // 設定瀏海位置
  bangs.position.set(0, 0.19, 0.23);
  // 將瀏海加入頭髮群組
  hairGroup.add(bangs);

  // 將頭髮群組加入角色總群組
  rootGroup.add(hairGroup);

  // 建立膠囊形狀軀幹幾何（半徑 0.19、圓柱長 0.16，總高 0.54）
  const torsoGeo = createCapsuleGeometry(0.19, 0.16, 8, 14);
  // 建立軀幹網格
  const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
  // 設定軀幹中心位於 Y = 0.65（範圍 Y = 0.38 至 0.92）
  torsoMesh.position.y = 0.65;
  // 將軀幹加入角色總群組
  rootGroup.add(torsoMesh);

  // 建立左肩關節群組（旋轉軸心位於左肩位置 (-0.25, 0.84, 0)）
  const leftArmJoint = new THREE.Group();
  // 設定左肩關節樞紐座標
  leftArmJoint.position.set(-0.25, 0.84, 0);
  // 建立膠囊形狀手臂幾何（半徑 0.055、圓柱長 0.27，總長 0.38）
  const armGeo = createCapsuleGeometry(0.055, 0.27, 6, 10);
  // 建立左臂網格
  const leftArmMesh = new THREE.Mesh(armGeo, shirtMat);
  // 將左臂網格向下偏移半個手臂長度，使其頂端剛好掛在肩膀關節軸心上
  leftArmMesh.position.y = -0.19;
  // 將左臂網格加入左肩關節群組
  leftArmJoint.add(leftArmMesh);
  // 將左肩關節群組加入角色總群組
  rootGroup.add(leftArmJoint);

  // 建立右肩關節群組（旋轉軸心位於右肩位置 (0.25, 0.84, 0)）
  const rightArmJoint = new THREE.Group();
  // 設定右肩關節樞紐座標
  rightArmJoint.position.set(0.25, 0.84, 0);
  // 建立右臂網格
  const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
  // 將右臂網格向下偏移半個手臂長度，使其頂端剛好掛在肩膀關節軸心上
  rightArmMesh.position.y = -0.19;
  // 將右臂網格加入右肩關節群組
  rightArmJoint.add(rightArmMesh);
  // 將右肩關節群組加入角色總群組
  rootGroup.add(rightArmJoint);

  // 建立左髖關節群組（旋轉軸心位於左髖位置 (-0.10, 0.42, 0)）
  const leftLegJoint = new THREE.Group();
  // 設定左髖關節樞紐座標
  leftLegJoint.position.set(-0.10, 0.42, 0);
  // 建立膠囊形狀腿部幾何（半徑 0.065、圓柱長 0.29，總長 0.42，足底剛好貼齊 Y=0.00）
  const legGeo = createCapsuleGeometry(0.065, 0.29, 6, 10);
  // 建立左腿網格
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  // 將左腿網格向下偏移半個腿長，使其頂端對齊髖關節軸心、底端貼齊地面
  leftLegMesh.position.y = -0.21;
  // 將左腿網格加入左髖關節群組
  leftLegJoint.add(leftLegMesh);
  // 將左髖關節群組加入角色總群組
  rootGroup.add(leftLegJoint);

  // 建立右髖關節群組（旋轉軸心位於右髖位置 (0.10, 0.42, 0)）
  const rightLegJoint = new THREE.Group();
  // 設定右髖關節樞紐座標
  rightLegJoint.position.set(0.10, 0.42, 0);
  // 建立右腿網格
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  // 將右腿網格向下偏移半個腿長，使其頂端對齊髖關節軸心、底端貼齊地面
  rightLegMesh.position.y = -0.21;
  // 將右腿網格加入右髖關節群組
  rightLegJoint.add(rightLegMesh);
  // 將右髖關節群組加入角色總群組
  rootGroup.add(rightLegJoint);

  // 回傳包含角色總群組、材質與四肢關節群組的結構物件
  return {
    rootGroup,
    shirtMat,
    hairMat,
    leftArmJoint,
    rightArmJoint,
    leftLegJoint,
    rightLegJoint
  };
// 結束 buildCapsuleCharacterRig 函式
}

// 建立顯示在玩家角色頭頂上方的 3D 名牌精靈（THREE.Sprite）
function createPlayerNameTag(initialName) {
  // 建立高解析度離屏 Canvas 畫布供繪製玩家名稱文字與膠囊底框
  const canvas = document.createElement('canvas');
  // 設定畫布寬度為 512 像素
  canvas.width = 512;
  // 設定畫布高度為 128 像素
  canvas.height = 128;
  // 取得 2D 繪圖上下文物件
  const ctx = canvas.getContext('2d');

  // 將 Canvas 轉換為 Three.js 紋理貼圖物件
  const texture = new THREE.CanvasTexture(canvas);
  // 設定紋理縮小時使用線性過濾讓文字邊緣平滑清晰
  texture.minFilter = THREE.LinearFilter;

  // 建立始終面向攝影機的精靈材質（開啟透明通道）
  const spriteMat = new THREE.SpriteMaterial({
    // 套用名稱文字貼圖
    map: texture,
    // 啟用透明背景
    transparent: true
  // 結束精靈材質設定
  });

  // 建立名牌精靈物件
  const sprite = new THREE.Sprite(spriteMat);
  // 設定名牌精靈的 3D 寬高比例（與 512:128 的 4:1 比例一致）
  sprite.scale.set(2.4, 0.6, 1);
  // 將名牌精靈放置在玩家頭頂與帽子正上方（Y = 2.18）
  sprite.position.set(0, 2.18, 0);

  // 將畫布、繪圖上下文、紋理與精靈存入 playerRig.nameTag 供隨時更新文字
  playerRig.nameTag = { canvas, ctx, texture, sprite };
  // 將名牌精靈掛載到玩家角色總群組上使其隨玩家移動
  player.add(sprite);
  // 立即繪製初始玩家名稱
  updatePlayerName(initialName);
// 結束 createPlayerNameTag 函式
}

// 即時更新並重繪顯示在玩家角色上方的玩家名稱文字
function updatePlayerName(nameText) {
  // 若名牌精靈尚未初始化完成則直接返回
  if (!playerRig.nameTag) return;
  // 取得名牌相關的畫布、繪圖上下文、紋理與精靈參考
  const { canvas, ctx, texture, sprite } = playerRig.nameTag;
  // 清除畫布上的舊文字與底框像素
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 去除前後空白字元取得實際要顯示的名稱字串
  const cleanName = (nameText || '').trim();
  // 若玩家名稱為空字串則隱藏頭頂名牌精靈
  if (cleanName === '') {
    // 隱藏名牌精靈
    sprite.visible = false;
    // 結束函式
    return;
  // 結束空字串判斷
  }

  // 顯示名牌精靈
  sprite.visible = true;
  // 設定文字字型與大小（粗體 46 像素微軟正黑體）
  ctx.font = 'bold 46px "Microsoft JhengHei", sans-serif';
  // 測量目前名稱文字的像素寬度
  const textWidth = ctx.measureText(cleanName).width;
  // 計算膠囊底框寬度（文字寬度加上左右內距並限制在畫布範圍內）
  const boxWidth = Math.min(canvas.width - 24, Math.max(150, textWidth + 68));
  // 計算膠囊底框高度
  const boxHeight = 74;
  // 計算膠囊底框置中的左上角 X 座標
  const boxX = (canvas.width - boxWidth) / 2;
  // 計算膠囊底框置中的左上角 Y 座標
  const boxY = (canvas.height - boxHeight) / 2;
  // 計算圓角半徑使其呈現膠囊外框
  const radius = boxHeight / 2;

  // 開始繪製半透明深色圓角膠囊底框路徑
  ctx.beginPath();
  // 移動至頂邊左端圓角起點
  ctx.moveTo(boxX + radius, boxY);
  // 繪製頂邊水平線至右端圓角
  ctx.lineTo(boxX + boxWidth - radius, boxY);
  // 繪製右側半圓弧
  ctx.arc(boxX + boxWidth - radius, boxY + radius, radius, -Math.PI / 2, Math.PI / 2);
  // 繪製底邊水平線至左端圓角
  ctx.lineTo(boxX + radius, boxY + boxHeight);
  // 繪製左側半圓弧
  ctx.arc(boxX + radius, boxY + radius, radius, Math.PI / 2, -Math.PI / 2);
  // 封閉膠囊路徑
  ctx.closePath();

  // 設定膠囊底框填滿半透明深石板色以突顯白色文字
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  // 填滿膠囊底框
  ctx.fill();
  // 設定膠囊外框線條寬度
  ctx.lineWidth = 3;
  // 設定膠囊外框為半透明亮白色描邊
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  // 繪製膠囊外框描邊
  ctx.stroke();

  // 設定文字水平置中對齊
  ctx.textAlign = 'center';
  // 設定文字垂直置中對齊
  ctx.textBaseline = 'middle';
  // 設定文字顏色為純白色
  ctx.fillStyle = '#ffffff';
  // 在畫布正中央繪製玩家名稱文字
  ctx.fillText(cleanName, canvas.width / 2, canvas.height / 2 + 2);

  // 通知 Three.js 該 Canvas 紋理已更新並需重新上傳至 GPU
  texture.needsUpdate = true;
// 結束 updatePlayerName 函式
}

// 建立可由玩家鍵盤控制並可客製化名稱、帽子、顏色、背包、眼鏡與寵物的主角
function createPlayer(x, z) {
  // 呼叫共用的 1:1.5 頭身比膠囊骨架建立函式（預設亮琥珀橘上衣與深栗棕頭髮）
  const rig = buildCapsuleCharacterRig(0xff9f1c, 0x4a2c18);
  // 指派角色總群組給全域變數 player
  player = rig.rootGroup;
  // 將玩家放置於指定平台甲板表面座標上
  player.position.set(x, DECK_Y, z);

  // 建立可切換顯示的帽子配件群組容器（掛載於頭頂 Y = 1.47 處）
  const hatsGroup = new THREE.Group();
  // 設定帽子群組基準高度
  hatsGroup.position.set(0, 1.47, 0);

  // 建立 1. 探險帽配件群組
  const explorerHat = new THREE.Group();
  // 建立探險帽紅棕色材質
  const expMat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 });
  // 建立探險帽寬帽簷圓柱
  const expBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 16), expMat);
  // 將寬帽簷加入探險帽群組
  explorerHat.add(expBrim);
  // 建立探險帽帽冠圓柱
  const expCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 16), expMat);
  // 設定帽冠高度
  expCrown.position.y = 0.09;
  // 將帽冠加入探險帽群組
  explorerHat.add(expCrown);
  // 將探險帽加入帽子總群組
  hatsGroup.add(explorerHat);

  // 建立 2. 鴨舌帽配件群組
  const capHat = new THREE.Group();
  // 建立鴨舌帽寶藍色材質
  const capMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 });
  // 建立鴨舌帽半球帽頂
  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.305, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  // 向下微調半球貼合頭頂
  capDome.position.y = -0.25;
  // 將半球帽頂加入鴨舌帽群組
  capHat.add(capDome);
  // 建立鴨舌帽前方帽舌（扁平圓柱造型）
  const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 12), capMat);
  // 設定帽舌向前伸出
  capVisor.position.set(0, -0.02, 0.26);
  // 讓帽舌略微前傾
  capVisor.rotation.x = 0.15;
  // 將帽舌加入鴨舌帽群組
  capHat.add(capVisor);
  // 預設隱藏鴨舌帽
  capHat.visible = false;
  // 將鴨舌帽加入帽子總群組
  hatsGroup.add(capHat);

  // 建立 3. 派對尖帽配件群組
  const partyHat = new THREE.Group();
  // 建立派對尖帽亮紫色材質
  const partyMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.5 });
  // 建立圓錐尖帽網格
  const partyCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 14), partyMat);
  // 設定尖帽高度位置
  partyCone.position.y = 0.20;
  // 將圓錐加入派對尖帽群組
  partyHat.add(partyCone);
  // 建立尖帽頂端金黃色毛球
  const partyPom = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
  );
  // 設定毛球位於尖帽頂端
  partyPom.position.y = 0.43;
  // 將毛球加入派對尖帽群組
  partyHat.add(partyPom);
  // 預設隱藏派對尖帽
  partyHat.visible = false;
  // 將派對尖帽加入帽子總群組
  hatsGroup.add(partyHat);

  // 建立 4. 小皇冠配件群組
  const crownHat = new THREE.Group();
  // 建立純金皇冠金屬材質
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.3, metalness: 0.5 });
  // 建立皇冠環狀底座
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.17, 0.14, 12), goldMat);
  // 設定皇冠底座高度
  crownBase.position.y = 0.06;
  // 將底座加入皇冠群組
  crownHat.add(crownBase);
  // 預設隱藏小皇冠
  crownHat.visible = false;
  // 將小皇冠加入帽子總群組
  hatsGroup.add(crownHat);

  // 將帽子總群組加入玩家角色群組
  player.add(hatsGroup);

  // 建立可切換顯示的 3D 背包群組（掛載於軀幹後方 -Z 側）
  const backpackGroup = new THREE.Group();
  // 設定背包位置於玩家背後
  backpackGroup.position.set(0, 0.68, -0.23);
  // 建立背包薄荷綠材質
  const packMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.65 });
  // 建立背包主體膠囊幾何
  const packBody = new THREE.Mesh(createCapsuleGeometry(0.14, 0.18, 6, 12), packMat);
  // 略微壓扁背包前後厚度使其貼合背部
  packBody.scale.set(1.1, 1.0, 0.68);
  // 將背包主體加入背包群組
  backpackGroup.add(packBody);
  // 建立背包小口袋膠囊
  const packPocket = new THREE.Mesh(
    createCapsuleGeometry(0.08, 0.08, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.65 })
  );
  // 設定小口袋位於背包後方偏下
  packPocket.position.set(0, -0.05, -0.09);
  // 將小口袋加入背包群組
  backpackGroup.add(packPocket);
  // 將背包群組加入玩家角色群組
  player.add(backpackGroup);

  // 建立可切換顯示的 3D 眼鏡群組（掛載於臉部前方眼睛高度 Y = 1.21）
  const glassesGroup = new THREE.Group();
  // 設定眼鏡群組高度與前後位置
  glassesGroup.position.set(0, 1.21, 0.295);
  // 建立深黑色鏡框材質
  const frameGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 });
  // 建立左圓形鏡框幾何（TorusGeometry 圓環）
  const leftRim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 16), frameGlassMat);
  // 設定左鏡框位置
  leftRim.position.set(-0.095, 0, 0);
  // 將左鏡框加入眼鏡群組
  glassesGroup.add(leftRim);
  // 建立右圓形鏡框
  const rightRim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 16), frameGlassMat);
  // 設定右鏡框位置
  rightRim.position.set(0.095, 0, 0);
  // 將右鏡框加入眼鏡群組
  glassesGroup.add(rightRim);
  // 建立連接左右鏡框的中間鼻樑架
  const bridgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.016), frameGlassMat);
  // 將鼻樑架加入眼鏡群組
  glassesGroup.add(bridgeBar);
  // 預設不戴眼鏡（隱藏眼鏡群組）
  glassesGroup.visible = false;
  // 將眼鏡群組加入玩家角色群組
  player.add(glassesGroup);

  // 將所有玩家關節、材質與配件群組儲存至全域 playerRig 物件
  playerRig = {
    shirtMat: rig.shirtMat,
    hairMat: rig.hairMat,
    leftArmJoint: rig.leftArmJoint,
    rightArmJoint: rig.rightArmJoint,
    leftLegJoint: rig.leftLegJoint,
    rightLegJoint: rig.rightLegJoint,
    hats: {
      explorer: explorerHat,
      cap: capHat,
      party: partyHat,
      crown: crownHat
    },
    backpackGroup,
    glassesGroup,
    phase: 0
  };

  // 建立玩家角色頭頂上方的預設名牌（初始顯示「冒險家」）
  createPlayerNameTag('冒險家');

  // 將玩家群組加入 3D 場景中
  scene.add(player);
// 結束 createPlayer 函式
}

// 接收左上角介面傳入的設定物件，即時更新玩家帽子、顏色、背包、眼鏡與寵物狀態
function updatePlayerCustomization(options) {
  // 若玩家尚未建立則直接返回
  if (!playerRig.shirtMat) return;
  // 若傳入新的帽子選項，逐一切換對應帽子顯示狀態
  if (options.hat !== undefined) {
    // 設定探險帽顯示與否
    playerRig.hats.explorer.visible = (options.hat === 'explorer');
    // 設定鴨舌帽顯示與否
    playerRig.hats.cap.visible = (options.hat === 'cap');
    // 設定派對尖帽顯示與否
    playerRig.hats.party.visible = (options.hat === 'party');
    // 設定小皇冠顯示與否
    playerRig.hats.crown.visible = (options.hat === 'crown');
  // 結束帽子更新判斷
  }
  // 若傳入新的上衣顏色，即時套用至玩家上衣與雙臂材質
  if (options.shirtColor !== undefined) {
    // 更新上衣材質顏色
    playerRig.shirtMat.color.set(options.shirtColor);
  // 結束上衣顏色更新判斷
  }
  // 若傳入新的頭髮顏色，即時套用至玩家頭髮材質
  if (options.hairColor !== undefined) {
    // 更新頭髮材質顏色
    playerRig.hairMat.color.set(options.hairColor);
  // 結束頭髮顏色更新判斷
  }
  // 若傳入背包開關狀態，切換背包群組可見性
  if (options.backpack !== undefined) {
    // 設定背包顯示或隱藏
    playerRig.backpackGroup.visible = options.backpack;
  // 結束背包狀態更新判斷
  }
  // 若傳入眼鏡開關狀態，切換眼鏡群組可見性
  if (options.glasses !== undefined) {
    // 設定眼鏡顯示或隱藏
    playerRig.glassesGroup.visible = options.glasses;
  // 結束眼鏡狀態更新判斷
  }
  // 若傳入寵物開關狀態，切換隨行小寵物可見性
  if (options.pet !== undefined && companionPet) {
    // 設定隨行小寵物顯示或隱藏
    companionPet.visible = options.pet;
  // 結束寵物狀態更新判斷
  }
// 結束 updatePlayerCustomization 函式
}

// 建立跟隨在玩家身旁的可愛迷你小狗寵物
function createCompanionPet(x, z) {
  // 呼叫共用的小狗模型建構函式（迷你尺寸縮放 0.72 倍）
  const petObj = buildDogModel(0xffd166, 0xe07a5f);
  // 指派小寵物群組給全域變數 companionPet
  companionPet = petObj.group;
  // 將隨行小寵物縮放為迷你可愛體型
  companionPet.scale.set(0.72, 0.72, 0.72);
  // 設定隨行小寵物初始位置於玩家身旁
  companionPet.position.set(x, DECK_Y, z);
  // 儲存隨行小寵物的四肢與尾巴關節供跟隨動畫使用
  companionParts = {
    legs: petObj.legs,
    tail: petObj.tail,
    phase: 0
  };
  // 將隨行小寵物加入場景中
  scene.add(companionPet);
// 結束 createCompanionPet 函式
}

// 檢查目標座標 (x, z) 是否位於三座平台或兩座橋樑的可行走範圍內
function isWalkable(x, z) {
  // 判斷是否位於第一座方形平台安全範圍內
  const onPlat1 = x >= -14.5 && x <= -3.5 && z >= -9.5 && z <= 1.5;
  // 判斷是否位於第二座方形平台安全範圍內
  const onPlat2 = x >= 1.5 && x <= 12.5 && z >= -9.5 && z <= 1.5;
  // 判斷是否位於第三座方形平台安全範圍內
  const onPlat3 = x >= 2.0 && x <= 12.0 && z >= 6.5 && z <= 15.5;
  // 判斷是否位於連接第一與第二座平台的橋樑範圍內
  const onBridge1 = x >= -3.6 && x <= 1.6 && z >= -5.4 && z <= -2.6;
  // 判斷是否位於連接第二與第三座平台的橋樑範圍內
  const onBridge2 = x >= 5.6 && x <= 8.4 && z >= 1.4 && z <= 6.6;
  // 只要位於任一平台或橋樑上即回傳 true 允許通行
  return onPlat1 || onPlat2 || onPlat3 || onBridge1 || onBridge2;
// 結束 isWalkable 函式
}

// 依據鍵盤 WASD 或方向鍵更新玩家移動、四肢關節擺動與隨行小寵物跟隨
function updatePlayer() {
  // 若玩家尚未建立則直接返回
  if (!player) return;
  // 若玩家正在輸入框內輸入玩家名稱，暫停鍵盤移動控制
  if (document.activeElement && document.activeElement.tagName === 'INPUT') {
    // 直接結束函式避免打字時人物移動
    return;
  // 結束輸入框焦點判斷
  }
  // 初始化水平移動輸入向量 X 分量
  let moveX = 0;
  // 初始化水平移動輸入向量 Z 分量
  let moveZ = 0;
  // 定義玩家每幀移動速度
  const moveSpeed = 0.09;

  // 若按下 W 鍵或上方向鍵，朝畫面正上方（-X, -Z）移動
  if (keyIsDown(87) || keyIsDown(UP_ARROW)) {
    // 累加向左後方（畫面正上方）的 X 向量
    moveX -= 1;
    // 累加向左後方（畫面正上方）的 Z 向量
    moveZ -= 1;
  // 結束向上移動判斷
  }
  // 若按下 S 鍵或下方向鍵，朝畫面正下方（+X, +Z）移動
  if (keyIsDown(83) || keyIsDown(DOWN_ARROW)) {
    // 累加向右前方（畫面正下方）的 X 向量
    moveX += 1;
    // 累加向右前方（畫面正下方）的 Z 向量
    moveZ += 1;
  // 結束向下移動判斷
  }
  // 若按下 A 鍵或左方向鍵，朝畫面正左方（-X, +Z）移動
  if (keyIsDown(65) || keyIsDown(LEFT_ARROW)) {
    // 累加朝畫面左側的 X 向量
    moveX -= 1;
    // 累加朝畫面左側的 Z 向量
    moveZ += 1;
  // 結束向左移動判斷
  }
  // 若按下 D 鍵或右方向鍵，朝畫面正右方（+X, -Z）移動
  if (keyIsDown(68) || keyIsDown(RIGHT_ARROW)) {
    // 累加朝畫面右側的 X 向量
    moveX += 1;
    // 累加朝畫面右側的 Z 向量
    moveZ -= 1;
  // 結束向右移動判斷
  }

  // 若玩家有按下任何移動按鍵
  if (moveX !== 0 || moveZ !== 0) {
    // 計算移動向量長度以便進行單位化
    const len = Math.hypot(moveX, moveZ);
    // 計算標準化後的 X 軸步進距離
    const stepX = (moveX / len) * moveSpeed;
    // 計算標準化後的 Z 軸步進距離
    const stepZ = (moveZ / len) * moveSpeed;
    // 計算嘗試移動後的 X 軸新位置
    const nextX = player.position.x + stepX;
    // 計算嘗試移動後的 Z 軸新位置
    const nextZ = player.position.z + stepZ;

    // 若新 X 座標位於可行走範圍內則更新玩家 X 座標
    if (isWalkable(nextX, player.position.z)) {
      // 套用新的 X 座標
      player.position.x = nextX;
    // 結束 X 軸碰撞判斷
    }
    // 若新 Z 座標位於可行走範圍內則更新玩家 Z 座標
    if (isWalkable(player.position.x, nextZ)) {
      // 套用新的 Z 座標
      player.position.z = nextZ;
    // 結束 Z 軸碰撞判斷
    }

    // 讓玩家角色身體面向目前移動的方向角度
    player.rotation.y = Math.atan2(stepX, stepZ);
    // 推進玩家行走擺動相位計時器
    playerRig.phase += 0.24;
    // 計算四肢關節前後擺動角度
    const swing = Math.sin(playerRig.phase) * 0.65;
    // 讓左髖關節前後擺動
    playerRig.leftLegJoint.rotation.x = swing;
    // 讓右髖關節反向前後擺動
    playerRig.rightLegJoint.rotation.x = -swing;
    // 讓左肩關節與右腿同向擺動
    playerRig.leftArmJoint.rotation.x = -swing * 0.85;
    // 讓右肩關節與左腿同向擺動
    playerRig.rightArmJoint.rotation.x = swing * 0.85;
  // 若玩家目前沒有按鍵移動則讓四肢關節恢復自然站立姿態
  } else {
    // 讓左髖關節平滑回到 0 度垂直角度
    playerRig.leftLegJoint.rotation.x *= 0.8;
    // 讓右髖關節平滑回到 0 度垂直角度
    playerRig.rightLegJoint.rotation.x *= 0.8;
    // 讓左肩關節平滑回到 0 度垂直角度
    playerRig.leftArmJoint.rotation.x *= 0.8;
    // 讓右肩關節平滑回到 0 度垂直角度
    playerRig.rightArmJoint.rotation.x *= 0.8;
  // 結束移動狀態判斷
  }

  // 更新隨行小寵物跟隨玩家的平滑移動與搖尾巴動畫
  if (companionPet && companionPet.visible) {
    // 計算寵物與玩家之間的 X 軸距離
    const dx = player.position.x - companionPet.position.x;
    // 計算寵物與玩家之間的 Z 軸距離
    const dz = player.position.z - companionPet.position.z;
    // 計算寵物與玩家之間的平面直線距離
    const dist = Math.hypot(dx, dz);
    // 推進寵物動畫計時器
    companionParts.phase += 0.25;
    // 讓隨行小狗尾巴持續開心地左右搖擺
    companionParts.tail.rotation.z = Math.sin(companionParts.phase * 1.6) * 0.45;
    // 若寵物距離玩家超過 0.95 單位則小跑步跟上玩家
    if (dist > 0.95) {
      // 計算跟隨速度
      const followSpeed = Math.min(0.085, (dist - 0.95) * 0.14);
      // 更新寵物 X 軸位置
      companionPet.position.x += (dx / dist) * followSpeed;
      // 更新寵物 Z 軸位置
      companionPet.position.z += (dz / dist) * followSpeed;
      // 讓寵物朝向玩家方向
      companionPet.rotation.y = Math.atan2(dx, dz);
      // 計算寵物四肢前後擺動角度
      const petSwing = Math.sin(companionParts.phase * 1.4) * 0.65;
      // 設定左前腳與右後腳同向擺動
      companionParts.legs[0].rotation.x = petSwing;
      // 設定右後腳擺動
      companionParts.legs[3].rotation.x = petSwing;
      // 設定右前腳與左後腳反向擺動
      companionParts.legs[1].rotation.x = -petSwing;
      // 設定左後腳擺動
      companionParts.legs[2].rotation.x = -petSwing;
    // 若已跟隨到玩家身邊則讓四肢恢復站立
    } else {
      // 逐一平滑歸零四隻腳的擺動角度
      companionParts.legs.forEach((leg) => { leg.rotation.x *= 0.8; });
    // 結束寵物距離判斷
    }
  // 結束隨行小寵物更新邏輯
  }
// 結束 updatePlayer 函式
}

// 建構低多邊形與膠囊組合的小狗 3D 模型（含關節四肢、垂耳與尾巴）
function buildDogModel(furColor, earColor) {
  // 建立小狗總群組容器
  const group = new THREE.Group();
  // 建立主毛色標準材質
  const furMat = new THREE.MeshStandardMaterial({ color: furColor, roughness: 0.72 });
  // 建立耳朵與鼻頭深色材質
  const earMat = new THREE.MeshStandardMaterial({ color: earColor, roughness: 0.75 });
  // 建立眼睛深黑色材質
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });

  // 建立小狗膠囊形狀軀幹幾何
  const bodyGeo = createCapsuleGeometry(0.16, 0.34, 6, 12);
  // 建立軀幹網格
  const body = new THREE.Mesh(bodyGeo, furMat);
  // 旋轉 90 度使膠囊水平躺平作為身體
  body.rotation.x = Math.PI / 2;
  // 設定軀幹離地高度
  body.position.set(0, 0.30, 0);
  // 將軀幹加入小狗群組
  group.add(body);

  // 建立小狗球體頭部幾何
  const headGeo = new THREE.SphereGeometry(0.17, 14, 12);
  // 建立頭部網格
  const head = new THREE.Mesh(headGeo, furMat);
  // 設定頭部位於軀幹前上方
  head.position.set(0, 0.44, 0.24);
  // 將頭部加入小狗群組
  group.add(head);

  // 建立小狗口鼻部膠囊幾何
  const snoutGeo = createCapsuleGeometry(0.075, 0.08, 6, 10);
  // 建立口鼻網格
  const snout = new THREE.Mesh(snoutGeo, furMat);
  // 旋轉口鼻朝向正前方
  snout.rotation.x = Math.PI / 2;
  // 設定口鼻位置
  snout.position.set(0, 0.40, 0.38);
  // 將口鼻加入小狗群組
  group.add(snout);

  // 建立小狗黑鼻頭小球體
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
  // 設定鼻頭位於口鼻最前端
  nose.position.set(0, 0.42, 0.45);
  // 將鼻頭加入小狗群組
  group.add(nose);

  // 建立小狗左右眼小球體幾何
  const eyeGeo = new THREE.SphereGeometry(0.024, 8, 8);
  // 建立左眼網格
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  // 設定左眼位置
  leftEye.position.set(-0.075, 0.48, 0.37);
  // 將左眼加入小狗群組
  group.add(leftEye);

  // 建立右眼網格
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  // 設定右眼位置
  rightEye.position.set(0.075, 0.48, 0.37);
  // 將右眼加入小狗群組
  group.add(rightEye);

  // 建立小狗垂耳膠囊幾何
  const earGeo = createCapsuleGeometry(0.045, 0.14, 6, 8);
  // 建立左垂耳網格
  const leftEar = new THREE.Mesh(earGeo, earMat);
  // 設定左耳貼於頭部左側並微向外傾
  leftEar.position.set(-0.16, 0.42, 0.22);
  // 傾斜左耳
  leftEar.rotation.z = 0.22;
  // 將左耳加入小狗群組
  group.add(leftEar);

  // 建立右垂耳網格
  const rightEar = new THREE.Mesh(earGeo, earMat);
  // 設定右耳貼於頭部右側
  rightEar.position.set(0.16, 0.42, 0.22);
  // 傾斜右耳
  rightEar.rotation.z = -0.22;
  // 將右耳加入小狗群組
  group.add(rightEar);

  // 建立小狗尾巴關節群組（軸心位於臀部後方）
  const tailJoint = new THREE.Group();
  // 設定尾巴關節位置
  tailJoint.position.set(0, 0.36, -0.24);
  // 建立尾巴膠囊幾何
  const tailGeo = createCapsuleGeometry(0.032, 0.16, 6, 8);
  // 建立尾巴網格
  const tailMesh = new THREE.Mesh(tailGeo, earMat);
  // 將尾巴向上微翹偏移
  tailMesh.position.set(0, 0.08, -0.04);
  // 設定尾巴向後翹起角度
  tailMesh.rotation.x = -0.55;
  // 將尾巴網格加入尾巴關節群組
  tailJoint.add(tailMesh);
  // 將尾巴關節群組加入小狗群組
  group.add(tailJoint);

  // 定義四隻腳的關節樞紐座標（左前、右前、左後、右後）
  const legOffsets = [
    [-0.10, 0.22, 0.16],
    [0.10, 0.22, 0.16],
    [-0.10, 0.22, -0.16],
    [0.10, 0.22, -0.16]
  ];
  // 宣告儲存四隻腳關節的陣列
  const legs = [];
  // 建立小狗腿部膠囊幾何
  const legGeo = createCapsuleGeometry(0.042, 0.14, 6, 8);
  // 逐一建立四個腿部關節群組並掛載膠囊腿網格
  legOffsets.forEach((pos) => {
    // 建立單腿關節群組
    const legJoint = new THREE.Group();
    // 設定關節樞紐座標
    legJoint.position.set(pos[0], pos[1], pos[2]);
    // 建立腿部網格
    const legMesh = new THREE.Mesh(legGeo, furMat);
    // 向下偏移使足底剛好貼齊 Y = 0 地面
    legMesh.position.y = -0.11;
    // 將腿部網格加入腿關節群組
    legJoint.add(legMesh);
    // 將腿關節群組加入小狗群組
    group.add(legJoint);
    // 存入 legs 陣列供行走擺動動畫使用
    legs.push(legJoint);
  // 結束四隻腳建立迴圈
  });

  // 回傳小狗總群組、四腿關節與尾巴關節
  return { group, legs, tail: tailJoint };
// 結束 buildDogModel 函式
}

// 建立會在場景各路徑點之間走動的小狗角色並註冊至 travelers 陣列
function createDog(waypoints, speed, furColor, earColor) {
  // 建構小狗 3D 模型
  const dogObj = buildDogModel(furColor, earColor);
  // 設定小狗初始座標於路徑第一個起點
  dogObj.group.position.copy(waypoints[0]);
  // 將小狗加入 3D 場景中
  scene.add(dogObj.group);

  // 將小狗註冊至全域 travelers 移動角色陣列
  travelers.push({
    // 標記角色類型為小狗
    type: 'dog',
    // 儲存 3D 群組物件
    mesh: dogObj.group,
    // 儲存路徑點陣列
    waypoints: waypoints,
    // 設定下一個目標路徑點索引為 1
    targetIndex: 1,
    // 設定正向移動方向
    direction: 1,
    // 儲存移動速度
    speed: speed,
    // 初始化動畫相位計時器
    phase: Math.random() * Math.PI * 2,
    // 儲存四腿關節參考
    legs: dogObj.legs,
    // 儲存尾巴關節參考
    tail: dogObj.tail
  // 結束小狗資料註冊
  });
// 結束 createDog 函式
}

// 建立會在場景各路徑點之間走動的小貓角色並註冊至 travelers 陣列
function createCat(waypoints, speed, furColor, accentColor) {
  // 建立小貓總群組容器
  const group = new THREE.Group();
  // 設定小貓初始座標於路徑第一個起點
  group.position.copy(waypoints[0]);

  // 建立小貓主毛色標準材質
  const furMat = new THREE.MeshStandardMaterial({ color: furColor, roughness: 0.68 });
  // 建立小貓耳朵內側與鼻吻點綴色材質
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.7 });
  // 建立小貓琥珀綠眼睛材質
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2ecc71, roughness: 0.25 });

  // 建立小貓修長膠囊形狀軀幹幾何
  const bodyGeo = createCapsuleGeometry(0.13, 0.32, 6, 12);
  // 建立軀幹網格
  const body = new THREE.Mesh(bodyGeo, furMat);
  // 旋轉 90 度使膠囊水平躺平
  body.rotation.x = Math.PI / 2;
  // 設定軀幹高度
  body.position.set(0, 0.26, 0);
  // 將軀幹加入小貓群組
  group.add(body);

  // 建立小貓圓滾球體頭部幾何
  const headGeo = new THREE.SphereGeometry(0.155, 14, 12);
  // 建立頭部網格
  const head = new THREE.Mesh(headGeo, furMat);
  // 設定頭部位置
  head.position.set(0, 0.40, 0.22);
  // 將頭部加入小貓群組
  group.add(head);

  // 建立小貓鼻吻點綴小球體
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), accentMat);
  // 設定鼻吻位於臉部前下方
  muzzle.position.set(0, 0.36, 0.35);
  // 將鼻吻加入小貓群組
  group.add(muzzle);

  // 建立小貓眼睛小球體幾何
  const eyeGeo = new THREE.SphereGeometry(0.024, 8, 8);
  // 建立左眼網格
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  // 設定左眼位置
  leftEye.position.set(-0.068, 0.42, 0.35);
  // 將左眼加入小貓群組
  group.add(leftEye);

  // 建立右眼網格
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  // 設定右眼位置
  rightEye.position.set(0.068, 0.42, 0.35);
  // 將右眼加入小貓群組
  group.add(rightEye);

  // 建立小貓尖三角形貓耳圓錐幾何
  const earGeo = new THREE.ConeGeometry(0.055, 0.13, 6);
  // 建立左尖耳網格
  const leftEar = new THREE.Mesh(earGeo, furMat);
  // 設定左耳位置於頭頂左側
  leftEar.position.set(-0.095, 0.55, 0.21);
  // 讓左耳微向外傾
  leftEar.rotation.z = 0.2;
  // 將左耳加入小貓群組
  group.add(leftEar);

  // 建立右尖耳網格
  const rightEar = new THREE.Mesh(earGeo, furMat);
  // 設定右耳位置於頭頂右側
  rightEar.position.set(0.095, 0.55, 0.21);
  // 讓右耳微向外傾
  rightEar.rotation.z = -0.2;
  // 將右耳加入小貓群組
  group.add(rightEar);

  // 建立小貓長尾巴關節群組（軸心位於臀部後方）
  const tailJoint = new THREE.Group();
  // 設定尾巴關節位置
  tailJoint.position.set(0, 0.30, -0.22);
  // 建立修長膠囊貓尾幾何
  const tailGeo = createCapsuleGeometry(0.024, 0.28, 6, 8);
  // 建立貓尾網格
  const tailMesh = new THREE.Mesh(tailGeo, accentMat);
  // 設定貓尾向上高舉偏移
  tailMesh.position.set(0, 0.14, -0.05);
  // 設定貓尾微向後彎曲角度
  tailMesh.rotation.x = -0.35;
  // 將貓尾網格加入尾巴關節群組
  tailJoint.add(tailMesh);
  // 將尾巴關節群組加入小貓群組
  group.add(tailJoint);

  // 定義小貓四隻腳的關節樞紐座標
  const legOffsets = [
    [-0.08, 0.19, 0.15],
    [0.08, 0.19, 0.15],
    [-0.08, 0.19, -0.15],
    [0.08, 0.19, -0.15]
  ];
  // 宣告儲存四隻貓腳關節的陣列
  const legs = [];
  // 建立小貓纖細腿部膠囊幾何
  const legGeo = createCapsuleGeometry(0.032, 0.13, 6, 8);
  // 逐一建立四個貓腿關節群組
  legOffsets.forEach((pos) => {
    // 建立單腿關節群組
    const legJoint = new THREE.Group();
    // 設定關節樞紐座標
    legJoint.position.set(pos[0], pos[1], pos[2]);
    // 建立腿部網格（白襪點綴色）
    const legMesh = new THREE.Mesh(legGeo, accentMat);
    // 向下偏移使足底剛好貼齊 Y = 0 地面
    legMesh.position.y = -0.095;
    // 將腿部網格加入腿關節群組
    legJoint.add(legMesh);
    // 將腿關節群組加入小貓群組
    group.add(legJoint);
    // 存入 legs 陣列
    legs.push(legJoint);
  // 結束四隻貓腳建立迴圈
  });

  // 將小貓加入 3D 場景中
  scene.add(group);

  // 將小貓註冊至全域 travelers 移動角色陣列
  travelers.push({
    // 標記角色類型為小貓
    type: 'cat',
    // 儲存 3D 群組物件
    mesh: group,
    // 儲存路徑點陣列
    waypoints: waypoints,
    // 設定下一個目標路徑點索引為 1
    targetIndex: 1,
    // 設定正向移動方向
    direction: 1,
    // 儲存移動速度
    speed: speed,
    // 初始化動畫相位計時器
    phase: Math.random() * Math.PI * 2,
    // 儲存四腿關節參考
    legs: legs,
    // 儲存尾巴關節參考
    tail: tailJoint
  // 結束小貓資料註冊
  });
// 結束 createCat 函式
}

// 建立可從一個點走到另一個點的 1:1.5 頭身比膠囊關節走路路人
function createPedestrian(waypoints, speed, shirtColor, hairColor) {
  // 呼叫共用的 1:1.5 頭身比膠囊骨架建立函式
  const rig = buildCapsuleCharacterRig(shirtColor, hairColor);
  // 取得角色總群組
  const personGroup = rig.rootGroup;
  // 將路人初始位置設於路徑第一個起點
  personGroup.position.copy(waypoints[0]);

  // 將路人群組加入 3D 場景中
  scene.add(personGroup);

  // 將此路人物件及其路徑、速度與關節參考存入全域 travelers 陣列
  travelers.push({
    // 標記類型為步行者
    type: 'pedestrian',
    // 儲存 3D 群組物件
    mesh: personGroup,
    // 儲存路徑點陣列
    waypoints: waypoints,
    // 設定下一個目標路徑點索引為 1
    targetIndex: 1,
    // 設定行進方向（1 為正向、-1 為折返）
    direction: 1,
    // 儲存移動速度
    speed: speed,
    // 初始化擺動動畫相位計時器
    phase: Math.random() * Math.PI * 2,
    // 儲存左肩關節參考供前後擺動動畫使用
    leftArmJoint: rig.leftArmJoint,
    // 儲存右肩關節參考供前後擺動動畫使用
    rightArmJoint: rig.rightArmJoint,
    // 儲存左髖關節參考供前後擺動動畫使用
    leftLegJoint: rig.leftLegJoint,
    // 儲存右髖關節參考供前後擺動動畫使用
    rightLegJoint: rig.rightLegJoint
  // 結束路人資料物件註冊
  });
// 結束 createPedestrian 函式
}

// 建立廣闊的淡藍色水面
function createWater() {
  // 建立長寬皆為 300 的平面幾何體作為水面
  const waterGeo = new THREE.PlaneGeometry(300, 300);
  // 建立淡藍色標準材質，具備微弱反光與柔和質感
  const waterMat = new THREE.MeshStandardMaterial({
    // 設定水面為清澈的淡藍色
    color: 0x85d4f7,
    // 設定適中的粗糙度以呈現柔和波光
    roughness: 0.38,
    // 設定微弱金屬度增加水面清透感
    metalness: 0.08
  // 結束水面材質設定
  });
  // 組合水面幾何與材質建立網格物件
  const water = new THREE.Mesh(waterGeo, waterMat);
  // 將平面繞 X 軸旋轉 -90 度使其水平躺平於 Y=0 高度
  water.rotation.x = -Math.PI / 2;
  // 設定水面位置於原點高度 0
  water.position.y = 0;
  // 將水面網格加入場景中
  scene.add(water);
// 結束 createWater 函式
}

// 動態繪製黃黑相間斜條紋的 Canvas 紋理貼圖
function createHazardStripeTexture(repeatX) {
  // 建立一個 128x128 像素的離屏 HTML Canvas 畫布
  const canvas = document.createElement('canvas');
  // 設定畫布寬度為 128 像素
  canvas.width = 128;
  // 設定畫布高度為 128 像素
  canvas.height = 128;
  // 取得 2D 繪圖上下文物件
  const ctx = canvas.getContext('2d');

  // 將整個畫布底色填滿亮黃色
  ctx.fillStyle = '#ffd000';
  // 繪製填滿整個畫布的黃色矩形
  ctx.fillRect(0, 0, 128, 128);

  // 設定黑色斜條紋的填色為深炭黑色
  ctx.fillStyle = '#222222';
  // 使用迴圈繪製多條 45 度傾斜的平行四邊形黑條紋
  for (let i = -128; i < 256; i += 64) {
    // 開始定義一條斜條紋的多邊形路徑
    ctx.beginPath();
    // 移動到條紋左上起點
    ctx.moveTo(i, 0);
    // 連接到條紋右上頂點（寬度 32 像素）
    ctx.lineTo(i + 32, 0);
    // 連接到條紋右下底點（向右偏移 128 像素形成 45 度斜角）
    ctx.lineTo(i + 160, 128);
    // 連接到條紋左下底點
    ctx.lineTo(i + 128, 128);
    // 封閉路徑
    ctx.closePath();
    // 將黑色填入斜條紋路徑內
    ctx.fill();
  // 結束斜條紋繪製迴圈
  }

  // 將 Canvas 轉換為 Three.js 紋理貼圖物件
  const texture = new THREE.CanvasTexture(canvas);
  // 設定水平方向紋理為重複平鋪模式
  texture.wrapS = THREE.RepeatWrapping;
  // 設定垂直方向紋理為重複平鋪模式
  texture.wrapT = THREE.RepeatWrapping;
  // 依據平台側面寬度調整水平重複次數，保持斜條紋比例一致
  texture.repeat.set(repeatX, 1);
  // 回傳製作完成的黃黑斜條紋貼圖
  return texture;
// 結束 createHazardStripeTexture 函式
}

// 建立浮在水面上的方形平台（側面貼有黃黑斜條紋）
function createPlatform(x, z, width, depth) {
  // 定義平台總高度為 1.6（使頂部高度恰好為 DECK_Y = 1.4，底部微浸入水中 0.2）
  const height = 1.6;
  // 建立長方體幾何形狀
  const geo = new THREE.BoxGeometry(width, height, depth);

  // 建立左右側面（沿 Z 軸深度方向）專用的黃黑斜條紋材質
  const sideZMat = new THREE.MeshStandardMaterial({
    // 套用依深度比例重複的黃黑斜條紋貼圖
    map: createHazardStripeTexture(depth / 1.6),
    // 設定材質粗糙度
    roughness: 0.5
  // 結束左右側面材質設定
  });

  // 建立前後側面（沿 X 軸寬度方向）專用的黃黑斜條紋材質
  const sideXMat = new THREE.MeshStandardMaterial({
    // 套用依寬度比例重複的黃黑斜條紋貼圖
    map: createHazardStripeTexture(width / 1.6),
    // 設定材質粗糙度
    roughness: 0.5
  // 結束前後側面材質設定
  });

  // 建立平台頂部甲板的淺灰白色石材地面材質
  const topMat = new THREE.MeshStandardMaterial({
    // 設定甲板表面為清爽的淺灰白色
    color: 0xeef2f5,
    // 設定表面粗糙度
    roughness: 0.75
  // 結束頂部材質設定
  });

  // 建立平台水下底面的深灰色材質
  const bottomMat = new THREE.MeshStandardMaterial({
    // 設定底面為深灰色
    color: 0x4a5568
  // 結束底面材質設定
  });

  // 依 BoxGeometry 六個面的順序（+X, -X, +Y, -Y, +Z, -Z）組合材質陣列
  const materials = [sideZMat, sideZMat, topMat, bottomMat, sideXMat, sideXMat];
  // 建立平台網格物件
  const platform = new THREE.Mesh(geo, materials);
  // 設定平台空間座標（Y 中心設於 0.6，讓頂部高度恰好為 1.4）
  platform.position.set(x, DECK_Y - height / 2, z);
  // 將平台加入場景中
  scene.add(platform);
// 結束 createPlatform 函式
}

// 建立連接兩座平台並附有黃色欄杆的低多邊形橋樑
function createBridge(x, z, width, depth, axis) {
  // 建立橋樑群組容器方便統一管理橋面與欄杆
  const bridgeGroup = new THREE.Group();
  // 將橋樑群組定位於指定中心座標與甲板高度
  bridgeGroup.position.set(x, DECK_Y, z);

  // 建立橋面長方體幾何（厚度為 0.24）
  const deckGeo = new THREE.BoxGeometry(width, 0.24, depth);
  // 建立橋面木紋棕褐色標準材質
  const deckMat = new THREE.MeshStandardMaterial({
    // 設定橋面為溫暖的淺木棕色
    color: 0xd2a679,
    // 設定表面粗糙度
    roughness: 0.7
  // 結束橋面材質設定
  });
  // 建立橋面網格物件
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  // 將橋面下移半個厚度，使橋面頂部與平台甲板（Y=0 相對高度）完全齊平
  deckMesh.position.y = -0.12;
  // 將橋面加入橋樑群組中
  bridgeGroup.add(deckMesh);

  // 建立鮮黃色的欄杆標準材質
  const railMat = new THREE.MeshStandardMaterial({
    // 設定欄杆為鮮明的亮黃色
    color: 0xffcc00,
    // 設定微光澤質感
    roughness: 0.4,
    // 設定低金屬度
    metalness: 0.15
  // 結束欄杆材質設定
  });

  // 定義欄杆高度為 0.95
  const railHeight = 0.95;
  // 定義立柱的圓柱幾何體（低多邊形 8 邊圓柱）
  const postGeo = new THREE.CylinderGeometry(0.08, 0.08, railHeight, 8);

  // 判斷橋樑延伸方向是否為 X 軸（連接左右兩座平台）
  if (axis === 'x') {
    // 計算橋樑兩側欄杆在 Z 軸上的偏移位置
    const sideOffsets = [-depth / 2 + 0.15, depth / 2 - 0.15];
    // 定義立柱在橋樑長度方向上的三個位置（左端、中央、右端）
    const postPositions = [-width / 2 + 0.2, 0, width / 2 - 0.2];
    // 針對前後兩側分別建立欄杆
    sideOffsets.forEach((zOff) => {
      // 在每個立柱位置建立垂直黃色圓柱
      postPositions.forEach((xOff) => {
        // 建立立柱網格
        const post = new THREE.Mesh(postGeo, railMat);
        // 設定立柱相對位置
        post.position.set(xOff, railHeight / 2, zOff);
        // 將立柱加入橋樑群組
        bridgeGroup.add(post);
      // 結束單側立柱迴圈
      });
      // 建立頂部橫向扶手長方體幾何
      const topBarGeo = new THREE.BoxGeometry(width - 0.2, 0.1, 0.1);
      // 建立頂部扶手網格
      const topBar = new THREE.Mesh(topBarGeo, railMat);
      // 設定頂部扶手高度位置
      topBar.position.set(0, railHeight, zOff);
      // 將頂部扶手加入橋樑群組
      bridgeGroup.add(topBar);

      // 建立中層橫向欄杆網格
      const midBar = new THREE.Mesh(topBarGeo, railMat);
      // 設定中層欄杆高度位置
      midBar.position.set(0, railHeight * 0.52, zOff);
      // 將中層欄杆加入橋樑群組
      bridgeGroup.add(midBar);
    // 結束前後兩側欄杆迴圈
    });
  // 若橋樑延伸方向為 Z 軸（連接前後兩座平台）
  } else {
    // 計算橋樑左右兩側欄杆在 X 軸上的偏移位置
    const sideOffsets = [-width / 2 + 0.15, width / 2 - 0.15];
    // 定義立柱在橋樑長度方向上的三個位置（後端、中央、前端）
    const postPositions = [-depth / 2 + 0.2, 0, depth / 2 - 0.2];
    // 針對左右兩側分別建立欄杆
    sideOffsets.forEach((xOff) => {
      // 在每個立柱位置建立垂直黃色圓柱
      postPositions.forEach((zOff) => {
        // 建立立柱網格
        const post = new THREE.Mesh(postGeo, railMat);
        // 設定立柱相對位置
        post.position.set(xOff, railHeight / 2, zOff);
        // 將立柱加入橋樑群組
        bridgeGroup.add(post);
      // 結束單側立柱迴圈
      });
      // 建立沿 Z 軸延伸的頂部橫向扶手幾何
      const topBarGeo = new THREE.BoxGeometry(0.1, 0.1, depth - 0.2);
      // 建立頂部扶手網格
      const topBar = new THREE.Mesh(topBarGeo, railMat);
      // 設定頂部扶手高度位置
      topBar.position.set(xOff, railHeight, 0);
      // 將頂部扶手加入橋樑群組
      bridgeGroup.add(topBar);

      // 建立中層橫向欄杆網格
      const midBar = new THREE.Mesh(topBarGeo, railMat);
      // 設定中層欄杆高度位置
      midBar.position.set(xOff, railHeight * 0.52, 0);
      // 將中層欄杆加入橋樑群組
      bridgeGroup.add(midBar);
    // 結束左右兩側欄杆迴圈
    });
  // 結束方向判斷條件式
  }

  // 將完整的橋樑群組加入 3D 場景中
  scene.add(bridgeGroup);
// 結束 createBridge 函式
}

// 建立低多邊形樹木（圓柱樹幹 ＋ 三顆大小不同的綠色或紫色多面體球）
function createTree(x, z, isPurple) {
  // 建立樹木群組容器
  const treeGroup = new THREE.Group();
  // 將樹木放置於平台甲板表面座標上
  treeGroup.position.set(x, DECK_Y, z);

  // 建立低多邊形圓柱樹幹幾何（頂半徑 0.18、底半徑 0.28、高度 1.8、7 邊形）
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7);
  // 建立樹幹深棕色平面著色材質
  const trunkMat = new THREE.MeshStandardMaterial({
    // 設定樹幹為自然深木棕色
    color: 0x7c5338,
    // 設定表面粗糙度
    roughness: 0.85,
    // 啟用平面著色以突顯低多邊形立體稜角
    flatShading: true
  // 結束樹幹材質設定
  });
  // 建立樹幹網格物件
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  // 將樹幹中心上移 0.9，使其底部剛好貼齊甲板表面
  trunk.position.y = 0.9;
  // 將樹幹加入樹木群組
  treeGroup.add(trunk);

  // 依據 isPurple 參數決定樹冠使用三種紫色系或三種綠色系色票
  const colors = isPurple
    // 若為紫色樹則選用深淺交錯的三種紫羅蘭色票
    ? [0x8e44ad, 0x9b59b6, 0x7d3c98]
    // 若為綠色樹則選用深淺交錯的三種草綠色票
    : [0x4caf50, 0x66bb6a, 0x388e3c];

  // 定義三顆大小與位置皆不同的多面體球參數陣列
  const crownSpecs = [
    // 第一顆：最大顆的主樹冠多面體球（半徑 1.15）
    { radius: 1.15, pos: [-0.25, 2.05, 0.18], color: colors[0] },
    // 第二顆：中等大小的中層樹冠多面體球（半徑 0.88）
    { radius: 0.88, pos: [0.45, 2.42, -0.22], color: colors[1] },
    // 第三顆：最小顆的頂層樹冠多面體球（半徑 0.68）
    { radius: 0.68, pos: [-0.05, 2.92, -0.05], color: colors[2] }
  // 結束三顆多面體球參數陣列
  ];

  // 逐一建立三顆不同大小的多面體球並組裝到樹幹上方
  crownSpecs.forEach((spec) => {
    // 使用正二十面體幾何（細節層級 0）建構低多邊形多面體球
    const sphereGeo = new THREE.IcosahedronGeometry(spec.radius, 0);
    // 建立低多邊形樹冠標準材質
    const sphereMat = new THREE.MeshStandardMaterial({
      // 套用對應的綠色或紫色色票
      color: spec.color,
      // 設定適中粗糙度
      roughness: 0.72,
      // 啟用平面著色展現多面體切面光影
      flatShading: true
    // 結束樹冠材質設定
    });
    // 建立樹冠多面體球網格
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
    // 設定該顆多面體球的相對偏移位置
    sphereMesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    // 給予微小旋轉角度讓每棵樹造型更自然生動
    sphereMesh.rotation.set(spec.radius, spec.pos[0], spec.pos[1]);
    // 將多面體球加入樹木群組
    treeGroup.add(sphereMesh);
  // 結束三顆多面體球建立迴圈
  });

  // 將組裝完成的低多邊形樹木加入場景中
  scene.add(treeGroup);
// 結束 createTree 函式
}

// 使用長方體與圓柱拼出低多邊形公園長椅
function createBench(x, z, rotationY) {
  // 建立長椅群組容器
  const benchGroup = new THREE.Group();
  // 將長椅定位於平台甲板上
  benchGroup.position.set(x, DECK_Y, z);
  // 設定長椅的水平朝向角度
  benchGroup.rotation.y = rotationY;

  // 建立暖木色椅面材質
  const woodMat = new THREE.MeshStandardMaterial({
    // 設定木板為溫暖焦糖木色
    color: 0xc2854c,
    // 設定木材粗糙度
    roughness: 0.75
  // 結束木頭材質設定
  });

  // 建立深灰鑄鐵椅腳材質
  const metalMat = new THREE.MeshStandardMaterial({
    // 設定椅腳為深鐵灰色
    color: 0x2f3640,
    // 設定金屬粗糙度
    roughness: 0.5
  // 結束金屬材質設定
  });

  // 建立椅面木板長方體幾何
  const seatGeo = new THREE.BoxGeometry(1.8, 0.1, 0.65);
  // 建立椅面網格
  const seat = new THREE.Mesh(seatGeo, woodMat);
  // 設定椅面離地高度為 0.48
  seat.position.set(0, 0.48, 0);
  // 將椅面加入長椅群組
  benchGroup.add(seat);

  // 建立椅背木板長方體幾何
  const backGeo = new THREE.BoxGeometry(1.8, 0.45, 0.08);
  // 建立椅背網格
  const backrest = new THREE.Mesh(backGeo, woodMat);
  // 設定椅背位於椅面後方並略微抬高
  backrest.position.set(0, 0.82, -0.28);
  // 讓椅背向後微傾 12 度提升造型感
  backrest.rotation.x = -0.2;
  // 將椅背加入長椅群組
  benchGroup.add(backrest);

  // 建立左右兩側的椅腳長方體幾何
  const legGeo = new THREE.BoxGeometry(0.12, 0.48, 0.55);
  // 建立左側椅腳網格
  const leftLeg = new THREE.Mesh(legGeo, metalMat);
  // 設定左側椅腳位置
  leftLeg.position.set(-0.7, 0.24, 0);
  // 將左側椅腳加入長椅群組
  benchGroup.add(leftLeg);

  // 建立右側椅腳網格
  const rightLeg = new THREE.Mesh(legGeo, metalMat);
  // 設定右側椅腳位置
  rightLeg.position.set(0.7, 0.24, 0);
  // 將右側椅腳加入長椅群組
  benchGroup.add(rightLeg);

  // 建立支撐椅背的圓柱支架幾何
  const supportGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.55, 6);
  // 建立左側椅背圓柱支架
  const leftSupport = new THREE.Mesh(supportGeo, metalMat);
  // 設定左側支架位置
  leftSupport.position.set(-0.7, 0.72, -0.26);
  // 使支架配合椅背微傾
  leftSupport.rotation.x = -0.2;
  // 將左側支架加入長椅群組
  benchGroup.add(leftSupport);

  // 建立右側椅背圓柱支架
  const rightSupport = new THREE.Mesh(supportGeo, metalMat);
  // 設定右側支架位置
  rightSupport.position.set(0.7, 0.72, -0.26);
  // 使支架配合椅背微傾
  rightSupport.rotation.x = -0.2;
  // 將右側支架加入長椅群組
  benchGroup.add(rightSupport);

  // 將組裝完成的長椅加入場景中
  scene.add(benchGroup);
// 結束 createBench 函式
}

// 使用圓柱、長方體與球體拼出低多邊形路燈
function createStreetLamp(x, z) {
  // 建立路燈群組容器
  const lampGroup = new THREE.Group();
  // 將路燈放置於平台甲板表面
  lampGroup.position.set(x, DECK_Y, z);

  // 建立路燈深藍灰色金屬桿材質
  const poleMat = new THREE.MeshStandardMaterial({
    // 設定燈柱為深藍灰金屬色
    color: 0x34495e,
    // 設定表面粗糙度
    roughness: 0.45,
    // 設定低金屬度
    metalness: 0.3
  // 結束燈柱材質設定
  });

  // 建立底部圓柱底座幾何
  const baseGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.3, 8);
  // 建立底座網格
  const base = new THREE.Mesh(baseGeo, poleMat);
  // 設定底座高度位置
  base.position.y = 0.15;
  // 將底座加入路燈群組
  lampGroup.add(base);

  // 建立主燈桿圓柱幾何（高度 3.2）
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.2, 8);
  // 建立主燈桿網格
  const pole = new THREE.Mesh(poleGeo, poleMat);
  // 設定主燈桿中心高度
  pole.position.y = 1.6;
  // 將主燈桿加入路燈群組
  lampGroup.add(pole);

  // 建立頂部橫向懸臂長方體幾何
  const armGeo = new THREE.BoxGeometry(0.65, 0.08, 0.08);
  // 建立懸臂網格
  const arm = new THREE.Mesh(armGeo, poleMat);
  // 設定懸臂位於燈桿頂部並向前伸出
  arm.position.set(0.26, 3.16, 0);
  // 將懸臂加入路燈群組
  lampGroup.add(arm);

  // 建立懸臂末端的圓柱形燈罩幾何
  const hoodGeo = new THREE.CylinderGeometry(0.12, 0.22, 0.14, 8);
  // 建立燈罩網格
  const hood = new THREE.Mesh(hoodGeo, poleMat);
  // 設定燈罩位於懸臂末端下方
  hood.position.set(0.52, 3.06, 0);
  // 將燈罩加入路燈群組
  lampGroup.add(hood);

  // 建立發光燈泡低多邊形球體幾何
  const bulbGeo = new THREE.IcosahedronGeometry(0.15, 0);
  // 建立帶暖黃色自發光效果的燈泡材質
  const bulbMat = new THREE.MeshStandardMaterial({
    // 設定燈泡基礎色為暖白黃色
    color: 0xfff3b0,
    // 設定暖黃色自發光顏色
    emissive: 0xffd166,
    // 設定自發光強度使其在場景中明亮溫馨
    emissiveIntensity: 0.85
  // 結束燈泡材質設定
  });
  // 建立燈泡球體網格
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  // 設定燈泡位於燈罩正下方
  bulb.position.set(0.52, 2.94, 0);
  // 將燈泡加入路燈群組
  lampGroup.add(bulb);

  // 將組裝完成的路燈加入場景中
  scene.add(lampGroup);
// 結束 createStreetLamp 函式
}

// 建立可從一個點騎到另一個點的低多邊形腳踏車騎士
function createCyclist(waypoints, speed, shirtColor, bikeColor) {
  // 建立腳踏車與騎士的總群組容器
  const cyclistGroup = new THREE.Group();
  // 將騎士初始座標設於路徑第一個起點
  cyclistGroup.position.copy(waypoints[0]);

  // 建立輪胎深黑色材質
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 });
  // 建立輪圈與手把銀灰色材質
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xbdc3c7, roughness: 0.4 });
  // 建立腳踏車車架彩色材質
  const frameMat = new THREE.MeshStandardMaterial({ color: bikeColor, roughness: 0.45 });
  // 建立騎士皮膚色材質
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdbac, roughness: 0.7 });
  // 建立騎士上衣材質
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
  // 建立騎士短褲深色材質
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x34495e, roughness: 0.75 });

  // 建立低多邊形扁平圓柱作為車輪幾何（半徑 0.34、輪胎寬 0.1、12 邊形）
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.1, 12);
  // 建立輪軸中心小球體幾何
  const hubGeo = new THREE.SphereGeometry(0.08, 6, 6);

  // 建立前輪群組容器（沿 +Z 方向為車頭前方）
  const frontWheel = new THREE.Group();
  // 設定前輪位置於車頭前方
  frontWheel.position.set(0, 0.34, 0.58);
  // 建立前輪胎網格
  const frontTire = new THREE.Mesh(wheelGeo, tireMat);
  // 繞 Z 軸旋轉 90 度使圓柱立起來成為車輪
  frontTire.rotation.z = Math.PI / 2;
  // 將前輪胎加入前輪群組
  frontWheel.add(frontTire);
  // 建立前輪輪軸球體
  const frontHub = new THREE.Mesh(hubGeo, metalMat);
  // 將前輪軸加入前輪群組
  frontWheel.add(frontHub);
  // 將前輪群組加入騎士總群組
  cyclistGroup.add(frontWheel);

  // 建立後輪群組容器
  const rearWheel = new THREE.Group();
  // 設定後輪位置於車尾後方
  rearWheel.position.set(0, 0.34, -0.58);
  // 建立後輪胎網格
  const rearTire = new THREE.Mesh(wheelGeo, tireMat);
  // 繞 Z 軸旋轉 90 度使圓柱立起來成為車輪
  rearTire.rotation.z = Math.PI / 2;
  // 將後輪胎加入後輪群組
  rearWheel.add(rearTire);
  // 建立後輪輪軸球體
  const rearHub = new THREE.Mesh(hubGeo, metalMat);
  // 將後輪軸加入後輪群組
  rearWheel.add(rearHub);
  // 將後輪群組加入騎士總群組
  cyclistGroup.add(rearWheel);

  // 建立腳踏車下管圓柱幾何
  const downTubeGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.78, 6);
  // 建立下管網格
  const downTube = new THREE.Mesh(downTubeGeo, frameMat);
  // 設定下管位置
  downTube.position.set(0, 0.56, 0.24);
  // 傾斜下管連接五通與前叉
  downTube.rotation.x = 0.72;
  // 將下管加入騎士總群組
  cyclistGroup.add(downTube);

  // 建立腳踏車立管與後叉組合幾何
  const seatTubeGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.68, 6);
  // 建立立管網格
  const seatTube = new THREE.Mesh(seatTubeGeo, frameMat);
  // 設定立管位置
  seatTube.position.set(0, 0.6, -0.26);
  // 傾斜立管連接座椅與後輪
  seatTube.rotation.x = -0.45;
  // 將立管加入騎士總群組
  cyclistGroup.add(seatTube);

  // 建立腳踏車前叉圓柱幾何
  const forkGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.74, 6);
  // 建立前叉網格
  const fork = new THREE.Mesh(forkGeo, frameMat);
  // 設定前叉位置
  fork.position.set(0, 0.68, 0.48);
  // 傾斜前叉連接前輪軸與龍頭
  fork.rotation.x = -0.26;
  // 將前叉加入騎士總群組
  cyclistGroup.add(fork);

  // 建立腳踏車橫向手把圓柱幾何
  const handleGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.52, 6);
  // 建立手把網格
  const handlebar = new THREE.Mesh(handleGeo, metalMat);
  // 繞 Z 軸旋轉 90 度使手把橫向放置
  handlebar.rotation.z = Math.PI / 2;
  // 設定手把位於龍頭頂端
  handlebar.position.set(0, 1.02, 0.38);
  // 將手把加入騎士總群組
  cyclistGroup.add(handlebar);

  // 建立腳踏車坐墊長方體幾何
  const saddleGeo = new THREE.BoxGeometry(0.16, 0.07, 0.26);
  // 建立坐墊網格
  const saddle = new THREE.Mesh(saddleGeo, tireMat);
  // 設定坐墊位於立管頂端
  saddle.position.set(0, 0.9, -0.25);
  // 將坐墊加入騎士總群組
  cyclistGroup.add(saddle);

  // 建立騎士球體頭部幾何
  const headGeo = new THREE.SphereGeometry(0.18, 12, 10);
  // 建立騎士頭部網格
  const head = new THREE.Mesh(headGeo, skinMat);
  // 設定頭部高度與略微前傾的水平位置
  head.position.set(0, 1.56, 0.06);
  // 將頭部加入騎士總群組
  cyclistGroup.add(head);

  // 建立騎士安全帽半圓球體幾何
  const helmetGeo = new THREE.SphereGeometry(0.195, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  // 建立安全帽網格（與車架同色系呼應）
  const helmet = new THREE.Mesh(helmetGeo, frameMat);
  // 設定安全帽戴在頭頂位置
  helmet.position.set(0, 1.58, 0.06);
  // 將安全帽加入騎士總群組
  cyclistGroup.add(helmet);

  // 建立騎士膠囊軀幹幾何
  const torsoGeo = createCapsuleGeometry(0.15, 0.22, 6, 10);
  // 建立騎士軀幹網格
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  // 設定軀幹位置於坐墊上方
  torso.position.set(0, 1.18, -0.12);
  // 讓騎士上身向前微傾 22 度呈現騎車姿勢
  torso.rotation.x = 0.38;
  // 將軀幹加入騎士總群組
  cyclistGroup.add(torso);

  // 建立騎士手臂膠囊幾何（向前伸握住手把）
  const armGeo = createCapsuleGeometry(0.045, 0.38, 6, 8);
  // 建立騎士左臂網格
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  // 設定左臂連接肩膀與左側手把
  leftArm.position.set(-0.2, 1.16, 0.16);
  // 傾斜左臂朝向手把
  leftArm.rotation.x = -0.95;
  // 將左臂加入騎士總群組
  cyclistGroup.add(leftArm);

  // 建立騎士右臂網格
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  // 設定右臂連接肩膀與右側手把
  rightArm.position.set(0.2, 1.16, 0.16);
  // 傾斜右臂朝向手把
  rightArm.rotation.x = -0.95;
  // 將右臂加入騎士總群組
  cyclistGroup.add(rightArm);

  // 建立騎士腿部膠囊幾何
  const legGeo = createCapsuleGeometry(0.055, 0.34, 6, 8);
  // 建立騎士左腿網格
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  // 設定左腿位置於左側踏板處
  leftLeg.position.set(-0.14, 0.68, -0.08);
  // 將左腿加入騎士總群組
  cyclistGroup.add(leftLeg);

  // 建立騎士右腿網格
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  // 設定右腿位置於右側踏板處
  rightLeg.position.set(0.14, 0.68, -0.08);
  // 將右腿加入騎士總群組
  cyclistGroup.add(rightLeg);

  // 將完整的腳踏車與騎士群組加入場景中
  scene.add(cyclistGroup);

  // 將此腳踏車騎士物件存入全域 travelers 陣列進行移動與動畫控制
  travelers.push({
    // 標記類型為腳踏車騎士
    type: 'cyclist',
    // 儲存總群組物件
    mesh: cyclistGroup,
    // 儲存路徑點陣列
    waypoints: waypoints,
    // 設定初始目標路徑點索引為 1
    targetIndex: 1,
    // 設定行進方向為正向循環
    direction: 1,
    // 儲存騎行速度
    speed: speed,
    // 初始化踩踏動畫相位計時器
    phase: Math.random() * Math.PI * 2,
    // 儲存前輪群組供旋轉動畫使用
    frontWheel: frontWheel,
    // 儲存後輪群組供旋轉動畫使用
    rearWheel: rearWheel,
    // 儲存左腿供踩踏上下運動使用
    leftLeg: leftLeg,
    // 儲存右腿供踩踏上下運動使用
    rightLeg: rightLeg
  // 結束騎士資料物件註冊
  });
// 結束 createCyclist 函式
}

// 每幀更新所有走路路人、腳踏車騎士、小狗與小貓的位置、轉向與肢體關節動作
function updateTravelers() {
  // 逐一走訪 travelers 陣列中的每一位移動角色
  travelers.forEach((t) => {
    // 取得目前正在前往的目標路徑點座標
    const target = t.waypoints[t.targetIndex];
    // 計算角色目前位置到目標點在 X 軸上的差值
    const dx = target.x - t.mesh.position.x;
    // 計算角色目前位置到目標點在 Z 軸上的差值
    const dz = target.z - t.mesh.position.z;
    // 計算平面直線距離
    const dist = Math.hypot(dx, dz);

    // 若距離目標點小於移動步幅，表示已抵達該路徑點
    if (dist < t.speed * 1.5) {
      // 判斷是否為首尾相連的閉合環狀路徑（起點與終點座標相同）
      const isLoop = t.waypoints[0].distanceTo(t.waypoints[t.waypoints.length - 1]) < 0.1;
      // 若為閉合環狀路徑則持續向前推進並循環回到起點
      if (isLoop) {
        // 遞增目標點索引並取餘數循環
        t.targetIndex = (t.targetIndex + 1) % (t.waypoints.length - 1);
      // 若為開放線段路徑則在起點與終點之間來回折返
      } else {
        // 依據目前前進或折返方向更新下一個目標點索引
        t.targetIndex += t.direction;
        // 若已到達終點則反轉方向準備折返
        if (t.targetIndex >= t.waypoints.length) {
          // 反轉方向為 -1
          t.direction = -1;
          // 將目標設為倒數第二個路�徑點
          t.targetIndex = t.waypoints.length - 2;
        // 若已折返回到起點則再次正向出發
        } else if (t.targetIndex < 0) {
          // 恢復正向方向為 1
          t.direction = 1;
          // 將目標設為第二個路徑點
          t.targetIndex = 1;
        // 結束邊界折返判斷
        }
      // 結束環狀或折返路徑判斷
      }
    // 若尚未抵達目標點則繼續朝目標前進
    } else {
      // 計算標準化後的 X 軸移動單位向量並乘以速度更新位置
      t.mesh.position.x += (dx / dist) * t.speed;
      // 計算標準化後的 Z 軸移動單位向量並乘以速度更新位置
      t.mesh.position.z += (dz / dist) * t.speed;
      // 計算面向目標點的目標 Y 軸旋轉角度
      const targetAngle = Math.atan2(dx, dz);
      // 讓角色平滑轉向目標前進方向
      t.mesh.rotation.y = targetAngle;
    // 結束抵達判斷條件式
    }

    // 推進角色的動畫相位計時器
    t.phase += t.speed * 5.0;

    // 若角色為走路路人，繞著肩膀與髖關節樞紐前後擺動手腳
    if (t.type === 'pedestrian') {
      // 計算正弦波擺動角度
      const swing = Math.sin(t.phase) * 0.6;
      // 設定左髖關節前後擺動
      t.leftLegJoint.rotation.x = swing;
      // 設定右髖關節反向前後擺動
      t.rightLegJoint.rotation.x = -swing;
      // 設定左肩關節與右腿同向擺動
      t.leftArmJoint.rotation.x = -swing * 0.8;
      // 設定右肩關節與左腿同向擺動
      t.rightArmJoint.rotation.x = swing * 0.8;
    // 若角色為腳踏車騎士，執行車輪轉動與雙腿踩踏動畫
    } else if (t.type === 'cyclist') {
      // 讓前輪隨騎行速度向前滾動
      t.frontWheel.rotation.x += t.speed * 2.8;
      // 讓後輪隨騎行速度向前滾動
      t.rearWheel.rotation.x += t.speed * 2.8;
      // 計算雙腿踩踏上下交替的位移量
      const pedal = Math.sin(t.phase) * 0.08;
      // 讓左腿上下踩踏並微幅前後擺動
      t.leftLeg.position.y = 0.68 + pedal;
      // 設定左腿踩踏角度變化
      t.leftLeg.rotation.x = -pedal * 3.5;
      // 讓右腿與左腿呈 180 度交替踩踏
      t.rightLeg.position.y = 0.68 - pedal;
      // 設定右腿踩踏角度變化
      t.rightLeg.rotation.x = pedal * 3.5;
    // 若角色為小狗或小貓，執行四肢交替奔跑擺動與尾巴搖晃動畫
    } else if (t.type === 'dog' || t.type === 'cat') {
      // 計算動物四肢擺動角度
      const animalSwing = Math.sin(t.phase * 1.4) * 0.62;
      // 設定左前腳擺動
      t.legs[0].rotation.x = animalSwing;
      // 設定右後腳與左前腳同向擺動
      t.legs[3].rotation.x = animalSwing;
      // 設定右前腳反向擺動
      t.legs[1].rotation.x = -animalSwing;
      // 設定左後腳與右前腳同向擺動
      t.legs[2].rotation.x = -animalSwing;
      // 讓小狗或小貓的尾巴隨步伐左右搖晃
      t.tail.rotation.z = Math.sin(t.phase * 1.8) * 0.42;
    // 結束角色動畫類型判斷
    }
  // 結束所有移動角色更新迴圈
  });
// 結束 updateTravelers 函式
}