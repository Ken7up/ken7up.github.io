import { PET_CATALOG } from './pet-house.js';

const UI_COLORS = {
    BG_WHITE: 0xffffff,
    BG_CREAM: 0xf5f0e6,
    BTN_GREEN: 0x4CAF50,
    BTN_RED: 0xF44336,
    BTN_ORANGE: 0xFF9800,
    BTN_BLUE: 0x2196F3,
    BTN_PURPLE: 0x7E57C2,
    BTN_GREY: 0x9E9E9E
};

// Cấu hình nâng cấp chậu theo cấp (loaiChau: 0 -> 1 -> 2 -> 3)
// upgradeTimeSec: thời gian nâng cấp tính bằng giây (1 phút = 60s, 2 phút = 120s, 3 phút = 180s)
const POT_UPGRADE_CONFIG = [
    { id: 0, name: 'Sọ Dừa',    frame: 0, costDau: 1000, reqChauId: null, reqChauCount: 0, costManh: 0,  upgradeTimeSec: 0 },
    { id: 1, name: 'Chậu Đồng', frame: 1, costDau: 2000, reqChauId: 0,    reqChauCount: 1, costManh: 20, upgradeTimeSec: 60 },
    { id: 2, name: 'Chậu Bạc',  frame: 2, costDau: 3000, reqChauId: 1,    reqChauCount: 1, costManh: 30, upgradeTimeSec: 120 },
    { id: 3, name: 'Chậu Vàng', frame: 3, costDau: 4000, reqChauId: 2,    reqChauCount: 1, costManh: 40, upgradeTimeSec: 180 }
];

const HOLD_DURATION_MS = 1000;

export default class BambooSystem extends Phaser.GameObjects.Container {
    constructor(scene, screenWidth, groundLevelY) {
        let bambooX = 110;
        let doiTreLen = 70;
        let baseBambooY = groundLevelY - doiTreLen;

        super(scene, bambooX, baseBambooY);
        scene.add.existing(this);

        this.scene = scene;
        this.screenWidth = screenWidth;
        this.screenHeight = scene.scale.height;
        this.danhSachChau = [];
        this.danhSachPetSlot = [];
        this.targetChau = null;
        this.targetPetSlot = null;
        this.targetPetSprite = null;
        this.placePetMode = 'place'; // 'place': bấm ô trống | 'swap': đổi pet
        this.excludedSwapPetId = null;

        // Trạng thái nhấn giữ 1 giây (vòng tròn tiến trình)
        this.holdTimer = null;
        this.holdTween = null;
        this.holdProgress = { value: 0 };
        this.isHoldingPot = false;
        this.holdTriggered = false;
        this.holdCircleBg = null;
        this.holdCircleArc = null;

        const BAMBOO_SETTINGS = {
            soDotTre: 57,
            chieuCaoMotDot: 100,
            chau_Scale: 0.85,
            chau_SpacingX: 100,
            soChauMoiTang: 5,
            // Cắt 18% phần đáy chậu và hạ chậu xuống để chậu lún sâu vào giữa lớp mây
            chau_BottomCropRatio: 0.23,
            chau_SinkOffsetY: -5
        };
        this.bambooSettings = BAMBOO_SETTINGS;

        let baseDepth = 2.8;
        this.setDepth(baseDepth);

        // --- Teru Bozu ---
        this.danhSachTeru = [];

        if (!scene.anims.exists('teru_quay')) {
            scene.anims.create({
                key: 'teru_quay',
                frames: scene.anims.generateFrameNumbers('terubozu', { start: 0, end: 3 }),
                frameRate: 1,
                repeat: -1
            });
        }

        // --- BỤI TRE ---
        this.buiTreTrai = scene.add.image(-70, 25, 'buitre').setOrigin(0.5, 1);
        this.buiTreTrai.setDepth(baseDepth - 0.1);
        this.buiTreTrai.setScale(1.0);
        this.buiTreTrai.setFlipX(true);
        this.add(this.buiTreTrai);

        this.buiTrePhai = scene.add.image(80, 20, 'buitre').setOrigin(0.5, 1);
        this.buiTrePhai.setDepth(baseDepth - 0.1);
        this.buiTrePhai.setScale(1.3);
        this.add(this.buiTrePhai);

        // --- 1. TẠO CÁC ĐỐT TRE, TẦNG MÂY, CHẬU, Ô ĐẶT THÚ CƯNG VÀ TERU BOZU ---
        for (let i = 0; i < BAMBOO_SETTINGS.soDotTre; i++) {
            let toaDoY = -(i * BAMBOO_SETTINGS.chieuCaoMotDot);

            let dotTre = scene.add.image(0, toaDoY, 'bamboo').setOrigin(0.5, 1);
            dotTre.setDepth(baseDepth + i);
            this.add(dotTre);

            if (i >= 20 && (i - 20) % 4 === 0 && i <= 54) {
                let cloudX = (screenWidth / 2) - bambooX - 10;
                let cloudY = toaDoY - BAMBOO_SETTINGS.chieuCaoMotDot + 40;

                let cloud = scene.add.image(cloudX, cloudY, 'tangmay').setOrigin(0.49, 0.6);
                cloud.setScale(0.83);
                cloud.setDepth(baseDepth + i + 0.5);
                this.add(cloud);

                let chau_OffsetX = 70;
                let startChauX = (cloudX + chau_OffsetX) - (BAMBOO_SETTINGS.chau_SpacingX * (BAMBOO_SETTINGS.soChauMoiTang - 1)) / 2;
                let tangIndex = (i - 20) / 4;
                let firstChauInFloor = null;

                for (let j = 0; j < BAMBOO_SETTINGS.soChauMoiTang; j++) {
                    let currentChauX = startChauX + (j * BAMBOO_SETTINGS.chau_SpacingX);
                    // Hạ nhẹ tọa độ Y để đáy chậu lún vào tầng mây
                    let currentChauY = cloudY + BAMBOO_SETTINGS.chau_SinkOffsetY;

                    let chau = scene.add.sprite(currentChauX, currentChauY, 'chau', 0);
                    chau.setOrigin(0.5, 0.98);
                    chau.setScale(BAMBOO_SETTINGS.chau_Scale);
                    chau.setDepth(baseDepth + i + 0.6);

                    // Cắt nhẹ một phần dưới đáy chậu để tạo cảm giác bị tầng mây che khuất
                    this.apDungCatDayChau(chau);

                    chau.setData('tang', tangIndex);
                    chau.setData('viTri', j);
                    chau.setData('loaiChau', 0);
                    chau.setData('daTrongCay', false);
                    chau.setData('isEmptySlot', false);
                    chau.setData('isUpgrading', false);

                    if (j === 0) {
                        firstChauInFloor = chau;
                    }

                    // Vùng bấm khi chậu đã bị gỡ (ô trống trên tầng mây)
                    let emptySlotHit = this.scene.add.zone(currentChauX, cloudY - 24, 72, 54)
                        .setOrigin(0.5, 0.5)
                        .setDepth(baseDepth + i + 0.65)
                        .setInteractive({ useHandCursor: true });

                    emptySlotHit.disableInteractive();
                    emptySlotHit.on('pointerdown', (pointer) => {
                        if (this.scene.isUIOpen || pointer.rightButtonDown()) return;
                        if (chau.getData('isEmptySlot')) {
                            this.openPlacePotUI(chau);
                        }
                    });

                    chau.setData('emptySlotHit', emptySlotHit);
                    chau.setData('smokeTimer', null);

                    this.ganSuKienChau(chau);

                    this.add(chau);
                    this.add(emptySlotHit);
                    this.danhSachChau.push(chau);

                    let teruY = cloudY + 10;
                    let teru = scene.add.sprite(currentChauX, teruY, 'terubozu', 0);
                    teru.setOrigin(0.5, 0);
                    teru.setScale(1.5);
                    teru.setDepth(cloud.depth - 0.1);
                    teru.play('teru_quay');

                    this.add(teru);
                    this.danhSachTeru.push(teru);
                }

                // Tạo ô đặt thú cưng bên trái tầng mây (mỗi tầng có 1 vị trí thú cưng)
                if (firstChauInFloor) {
                    this.taoOThuCungTrenTangMay(tangIndex, firstChauInFloor, baseDepth + i + 0.65);
                }
            }
        }

        // --- 2. NGỌN TRE VÀ GỐC TRE ---
        let topY = -(BAMBOO_SETTINGS.soDotTre * BAMBOO_SETTINGS.chieuCaoMotDot);
        this.caoNhatCuaGame = topY - 120;

        let ngontre = scene.add.image(0, topY, 'ngontre').setOrigin(0.5, 1).setDepth(baseDepth + BAMBOO_SETTINGS.soDotTre);
        this.add(ngontre);

        let pandaBase = scene.add.image(0, 22, 'goctre').setOrigin(0.5, 0.78).setDepth(1000).setScale(1.5);
        this.add(pandaBase);

        this.setScale(0.4);

        // Khởi tạo vòng tròn tiến trình nhấn giữ & các giao diện
        this.createHoldProgressCircle();
        this.createEmptyPotChoiceUI();
        this.createPotActionMenuUI();
        this.createPetActionMenuUI();
        this.createUpgradeUI();
        this.createPlacePotUI();
        this.createPlacePetUI();

        // Kích hoạt hiệu ứng cho các tầng mây chưa có thú cưng
        this.capNhatHieuUngTatCaOThuCung();

        scene.events.once('shutdown', this.destroyUI, this);
    }

    // =========================================================================
    // KHU VỰC QUẢN LÝ Ô ĐẶT THÚ CƯNG TRÊN TẦNG MÂY
    // =========================================================================

    taoOThuCungTrenTangMay(tangIndex, firstChau, depth) {
        let petX = firstChau.x - 110;
        let petY = firstChau.y + 5;

        let petSlotHit = this.scene.add.zone(petX, petY - 34, 78, 66)
            .setOrigin(0.5, 0.5)
            .setDepth(depth)
            .setInteractive({ useHandCursor: true });

        let slotData = {
            tang: tangIndex,
            x: petX,
            y: petY,
            depth: firstChau.depth + 0.5,
            hitZone: petSlotHit,
            petSprite: null,
            effectTimer: null,
            auraRing: null,
            auraTween: null,
            pawBadge: null,
            pawTween: null
        };

        petSlotHit.on('pointerdown', (pointer) => {
            if (this.scene.isUIOpen || pointer.rightButtonDown()) return;
            // Nếu tầng mây này chưa có thú cưng thì mở bảng chọn thú cưng đang sở hữu
            if (!this.coThuCungTrenTang(tangIndex)) {
                this.openPlacePetUI(slotData);
            }
        });

        this.add(petSlotHit);
        this.danhSachPetSlot.push(slotData);
    }

    coThuCungTrenTang(tangIndex) {
        if (Array.isArray(this.scene.danhSachPet)) {
            let found = this.scene.danhSachPet.find(p => p && p.active && p.getData('tang') === tangIndex);
            if (found) return true;
        }
        let slot = this.danhSachPetSlot.find(s => s.tang === tangIndex);
        return Boolean(slot && slot.petSprite && slot.petSprite.active);
    }

    capNhatHieuUngTatCaOThuCung() {
        if (!Array.isArray(this.danhSachPetSlot)) return;
        this.danhSachPetSlot.forEach(slot => {
            if (this.coThuCungTrenTang(slot.tang)) {
                this.dungHieuUngOThuCung(slot);
                if (slot.hitZone) slot.hitZone.disableInteractive();
            } else {
                if (slot.hitZone) slot.hitZone.setInteractive({ useHandCursor: true });
                this.batDauHieuUngOThuCung(slot);
            }
        });
    }

    // Hiệu ứng ô trống đặt thú cưng
    batDauHieuUngOThuCung(slot) {
        if (!slot || this.coThuCungTrenTang(slot.tang) || !this.scene || !this.scene.add) return;
        if (slot.effectTimer || slot.auraRing) return;

        let slotX = slot.x;
        let slotY = slot.y - 36;

        let auraRing = this.scene.add.graphics();
        auraRing.lineStyle(2.2, 0xCE93D8, 0.85);
        auraRing.strokeEllipse(0, 0, 62, 24);
        auraRing.lineStyle(1.4, 0x80DEEA, 0.7);
        auraRing.strokeEllipse(0, 0, 44, 16);
        auraRing.fillStyle(0xE1BEE7, 0.2);
        auraRing.fillEllipse(0, 0, 62, 24);
        auraRing.setPosition(slotX, slotY + 16);
        auraRing.setDepth(slot.depth - 0.1);
        this.add(auraRing);

        let auraTween = this.scene.tweens.add({
            targets: auraRing,
            scaleX: { from: 0.88, to: 1.15 },
            scaleY: { from: 0.88, to: 1.15 },
            alpha: { from: 0.9, to: 0.35 },
            duration: 1050,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        let pawBadge = this.scene.add.text(slotX, slotY - 4, '🐾', {
            fontSize: '18px'
        }).setOrigin(0.5).setAlpha(0.75).setDepth(slot.depth - 0.05);
        this.add(pawBadge);

        let pawTween = this.scene.tweens.add({
            targets: pawBadge,
            y: slotY - 12,
            alpha: { from: 0.85, to: 0.35 },
            scale: { from: 0.92, to: 1.08 },
            duration: 1100,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        const spawnPetSparkle = () => {
            if (!slot || this.coThuCungTrenTang(slot.tang) || !this.scene || !this.scene.add) return;

            let startX = slot.x + Phaser.Math.Between(-22, 22);
            let startY = slot.y - Phaser.Math.Between(18, 34);
            let radius = Phaser.Math.Between(3, 5);
            let palette = [0xE040FB, 0x80DEEA, 0xB388FF, 0x64FFDA];
            let color = Phaser.Utils.Array.GetRandom(palette);

            let orb = this.scene.add.graphics();
            orb.fillStyle(color, 0.92);
            orb.fillCircle(0, 0, radius);
            orb.lineStyle(1.2, 0xffffff, 0.85);
            orb.strokeCircle(0, 0, radius + 1.5);

            orb.setPosition(startX, startY);
            orb.setDepth(slot.depth);
            orb.setScale(0.35);
            orb.setAlpha(0);
            this.add(orb);

            let driftX = startX + Phaser.Math.Between(-18, 18);
            let targetY = startY - Phaser.Math.Between(30, 50);
            let duration = Phaser.Math.Between(1100, 1550);

            this.scene.tweens.add({
                targets: orb,
                x: driftX,
                y: targetY,
                scale: { from: 0.4, to: Phaser.Math.FloatBetween(0.95, 1.3) },
                alpha: { from: 0.95, to: 0 },
                duration: duration,
                ease: 'Cubic.easeOut',
                onComplete: () => {
                    if (orb && orb.active) orb.destroy();
                }
            });
        };

        const spawnMysticWisp = () => {
            if (!slot || this.coThuCungTrenTang(slot.tang) || !this.scene || !this.scene.add) return;

            let dir = Phaser.Math.RND.sign();
            let startX = slot.x - dir * Phaser.Math.Between(10, 18);
            let startY = slot.y - Phaser.Math.Between(22, 36);

            let wisp = this.scene.add.graphics();
            wisp.fillStyle(0xE1BEE7, 0.42);
            wisp.fillEllipse(0, 0, Phaser.Math.Between(24, 34), Phaser.Math.Between(6, 10));
            wisp.setPosition(startX, startY);
            wisp.setDepth(slot.depth - 0.08);
            wisp.setAlpha(0);
            this.add(wisp);

            this.scene.tweens.add({
                targets: wisp,
                x: startX + dir * Phaser.Math.Between(18, 28),
                y: startY - Phaser.Math.Between(8, 16),
                alpha: { from: 0.52, to: 0 },
                scaleX: { from: 0.8, to: 1.25 },
                duration: 1250,
                ease: 'Sine.easeOut',
                onComplete: () => {
                    if (wisp && wisp.active) wisp.destroy();
                }
            });
        };

        spawnPetSparkle();
        spawnMysticWisp();
        this.scene.time.delayedCall(240, spawnPetSparkle);

        let timer = this.scene.time.addEvent({
            delay: 460,
            callback: () => {
                spawnPetSparkle();
                if (Phaser.Math.Between(0, 1) === 0) {
                    spawnMysticWisp();
                }
            },
            loop: true
        });

        slot.effectTimer = timer;
        slot.auraRing = auraRing;
        slot.auraTween = auraTween;
        slot.pawBadge = pawBadge;
        slot.pawTween = pawTween;
    }

    dungHieuUngOThuCung(slot) {
        if (!slot) return;

        if (slot.effectTimer) {
            slot.effectTimer.remove(false);
            slot.effectTimer = null;
        }
        if (slot.auraTween) {
            slot.auraTween.stop();
            slot.auraTween = null;
        }
        if (slot.auraRing) {
            if (slot.auraRing.active) slot.auraRing.destroy();
            slot.auraRing = null;
        }
        if (slot.pawTween) {
            slot.pawTween.stop();
            slot.pawTween = null;
        }
        if (slot.pawBadge) {
            if (slot.pawBadge.active) slot.pawBadge.destroy();
            slot.pawBadge = null;
        }
    }

    layDanhSachThuCungDangSoHuu() {
        let ownedIds = new Set(Array.isArray(this.scene.ownedPets) ? this.scene.ownedPets : []);
        if (this.scene.hasStoneGolem) {
            ownedIds.add('nguoida');
        }

        let result = [];
        ownedIds.forEach(petId => {
            let cfg = PET_CATALOG.find(item => item.id === petId);
            if (!cfg) return;

            let deployedPet = Array.isArray(this.scene.danhSachPet)
                ? this.scene.danhSachPet.find(p => p && p.active && (p.getData('petId') === petId || p.texture.key === cfg.texture))
                : null;

            result.push({
                ...cfg,
                deployedTang: deployedPet ? deployedPet.getData('tang') : null,
                deployedSprite: deployedPet || null
            });
        });

        return result;
    }

    // --- GIAO DIỆN CHỌN THÚ CƯNG ĐANG SỞ HỮU ĐỂ ĐẶT LÊN TẦNG MÂY ---
    createPlacePetUI() {
        const w = this.screenWidth;
        const h = this.screenHeight;

        this.placePetContainer = this.scene.add.container(w / 2, h / 2)
            .setDepth(9996)
            .setScrollFactor(0)
            .setVisible(false);

        let overlay = this.scene.add.rectangle(0, 0, w, h, 0x000000, 0.62)
            .setInteractive()
            .setScrollFactor(0);

        let bg = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_WHITE, 1)
            .fillRoundedRect(-260, -210, 520, 420, 20);

        this.placePetTitle = this.scene.add.text(0, -172, 'CHỌN THÚ CƯNG ĐẶT LÊN TẦNG MÂY', {
            fontSize: '22px',
            fill: '#4A148C',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let closeBtn = this.scene.add.rectangle(0, 172, 160, 44, UI_COLORS.BTN_RED, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let closeTxt = this.scene.add.text(0, 172, 'Đóng', {
            fontSize: '18px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        closeBtn.on('pointerdown', () => this.closePlacePetUI());

        this.placePetContainer.add([overlay, bg, this.placePetTitle, closeBtn, closeTxt]);
        this.placePetContentGroup = this.scene.add.group();
    }

    openPlacePetUI(slot, options = {}) {
        if (!slot || this.coThuCungTrenTang(slot.tang)) return;
        this.targetPetSlot = slot;
        this.placePetMode = options.mode || 'place';
        this.excludedSwapPetId = options.excludePetId || null;
        this.scene.isUIOpen = true;
        this.refreshPlacePetUI();
        this.placePetContainer.setVisible(true);
    }

    closePlacePetUI() {
        if (this.placePetContainer) {
            this.placePetContainer.setVisible(false);
        }
        this.targetPetSlot = null;
        this.placePetMode = 'place';
        this.excludedSwapPetId = null;
        this.scene.isUIOpen = false;
    }

    refreshPlacePetUI() {
        this.placePetContentGroup.clear(true, true);

        if (!this.targetPetSlot) return;
        let tang = (this.targetPetSlot.tang || 0) + 1;
        let isSwapMode = this.placePetMode === 'swap';
        this.placePetTitle.setText(isSwapMode ? `Đổi thú cưng - Tầng ${tang}` : `Đặt thú cưng - Tầng ${tang}`);

        let ownedPets = this.layDanhSachThuCungDangSoHuu();
        let displayPets = isSwapMode
            ? ownedPets.filter(p => p.deployedTang === null && p.id !== this.excludedSwapPetId)
            : ownedPets;

        if (displayPets.length === 0) {
            let emptyText = isSwapMode
                ? 'Không còn thú cưng nào chưa được đặt để đổi!'
                : 'Bạn chưa sở hữu thú cưng nào.\nHãy ghé Nhà Thú Cưng ở đảo đất để đổi nhé!';
            let emptyMsg = this.scene.add.text(0, -10, emptyText, {
                fontSize: '18px',
                fill: '#666666',
                align: 'center',
                lineSpacing: 6,
                wordWrap: { width: 440 }
            }).setOrigin(0.5);
            this.placePetContentGroup.add(emptyMsg);
            this.placePetContainer.add(emptyMsg);
            return;
        }

        let startY = -100;
        let rowHeight = 76;

        displayPets.slice(0, 3).forEach((petItem, index) => {
            let y = startY + index * rowHeight;

            let rowBg = this.scene.add.graphics()
                .fillStyle(UI_COLORS.BG_CREAM, 1)
                .fillRoundedRect(-225, y - 30, 450, 62, 14);

            let icon = this.scene.add.sprite(-182, y, petItem.texture, petItem.frame || 0);
            let maxIconSize = 48;
            let iconScale = Math.min(maxIconSize / icon.width, maxIconSize / icon.height);
            icon.setScale(iconScale);

            let isDeployedElsewhere = petItem.deployedTang !== null && petItem.deployedTang !== this.targetPetSlot.tang;
            let statusStr = isDeployedElsewhere
                ? `Đang ở Tầng ${petItem.deployedTang + 1}`
                : 'Sẵn sàng đặt';

            let nameLabel = this.scene.add.text(-142, y - 11, petItem.name, {
                fontSize: '18px',
                fill: '#3E2723',
                fontStyle: 'bold'
            }).setOrigin(0, 0.5);

            let statusLabel = this.scene.add.text(-142, y + 12, statusStr, {
                fontSize: '14px',
                fill: isDeployedElsewhere ? '#757575' : '#2E7D32',
                fontStyle: 'bold'
            }).setOrigin(0, 0.5);

            let btnColor = isDeployedElsewhere ? UI_COLORS.BTN_GREY : UI_COLORS.BTN_GREEN;
            let btnLabel = isDeployedElsewhere ? 'Đã đặt' : (isSwapMode ? 'Chọn đổi' : 'Đặt lên');

            let btnPlace = this.scene.add.rectangle(152, y, 112, 40, btnColor, 1)
                .setInteractive({ useHandCursor: !isDeployedElsewhere })
                .setScrollFactor(0);
            let btnPlaceTxt = this.scene.add.text(152, y, btnLabel, {
                fontSize: '16px',
                fill: '#ffffff',
                fontStyle: 'bold'
            }).setOrigin(0.5);

            btnPlace.on('pointerdown', () => {
                if (isDeployedElsewhere) {
                    this.showToast(`${petItem.name} đã đặt ở Tầng ${petItem.deployedTang + 1}! Hãy nhấn giữ 1s vào pet để cất.`);
                    return;
                }
                this.thucHienDatThuCungLenTang(petItem.id);
            });

            let rowItems = [rowBg, icon, nameLabel, statusLabel, btnPlace, btnPlaceTxt];
            this.placePetContentGroup.addMultiple(rowItems);
            this.placePetContainer.add(rowItems);
        });
    }

    thucHienDatThuCungLenTang(petId) {
        if (!this.targetPetSlot) return;
        let slot = this.targetPetSlot;

        if (this.coThuCungTrenTang(slot.tang)) {
            this.showToast('Tầng mây này đã có thú cưng rồi!');
            this.closePlacePetUI();
            return;
        }

        let ownedPets = this.layDanhSachThuCungDangSoHuu();
        let petCfg = ownedPets.find(p => p.id === petId);
        if (!petCfg) {
            this.showToast('Bạn chưa sở hữu thú cưng này!');
            this.refreshPlacePetUI();
            return;
        }

        if (petCfg.deployedSprite && petCfg.deployedSprite.active) {
            this.showToast(`${petCfg.name} đã đặt ở Tầng ${petCfg.deployedTang + 1}! Hãy nhấn giữ 1s vào pet để cất.`);
            this.refreshPlacePetUI();
            return;
        }

        this.dungHieuUngOThuCung(slot);
        if (slot.hitZone) {
            slot.hitZone.disableInteractive();
        }

        let petSprite = this.scene.add.sprite(slot.x, slot.y, petCfg.texture).setOrigin(0.5, 1);
        petSprite.setScale(petCfg.scale || 0.5);
        petSprite.setFlipX(Boolean(petCfg.flipX));
        petSprite.setDepth(slot.depth);
        if (petCfg.idleAnim && this.scene.anims.exists(petCfg.idleAnim)) {
            petSprite.play(petCfg.idleAnim);
        }

        petSprite.setData('petId', petCfg.id);
        petSprite.setData('petName', petCfg.name);
        petSprite.setData('tang', slot.tang);
        petSprite.setData('homeX', slot.x);
        petSprite.setData('homeY', slot.y);
        petSprite.setData('homeDepth', slot.depth);
        petSprite.setData('isBusy', false);

        this.ganSuKienThuCung(petSprite);

        if (!Array.isArray(this.scene.danhSachPet)) {
            this.scene.danhSachPet = [];
        }
        this.scene.danhSachPet.push(petSprite);
        slot.petSprite = petSprite;

        this.add(petSprite);

        this.capNhatHieuUngTatCaOThuCung();

        this.closePlacePetUI();
        this.showToast(`🐾 Đã đặt ${petCfg.name} lên Tầng ${slot.tang + 1}!`);
    }

    ganSuKienThuCung(petSprite) {
        if (!petSprite) return;
        petSprite.setInteractive({ useHandCursor: true });

        petSprite.on('pointerdown', (pointer) => {
            if (this.scene.isUIOpen || pointer.rightButtonDown()) return;
            this.batDauNhanGiuThuCung(petSprite);
        });

        petSprite.on('pointerup', () => {
            if (!this.isHoldingPot) return;
            this.huyNhanGiuChau();
        });

        petSprite.on('pointerout', () => {
            if (this.isHoldingPot && !this.holdTriggered) {
                this.huyNhanGiuChau();
            }
        });
    }

    batDauNhanGiuThuCung(petSprite) {
        this.huyNhanGiuChau();

        this.isHoldingPot = true;
        this.holdTriggered = false;
        this.holdProgress.value = 0;

        let tamPet = this.layTamChauTrenManHinh(petSprite);
        let centerX = tamPet.x;
        let centerY = tamPet.y - 48;
        let radius = 14;
        let thickness = 3.5;
        let startAngle = Phaser.Math.DegToRad(-90);

        this.holdCircleBg.clear();
        this.holdCircleBg.fillStyle(0x1b1b1b, 0.78);
        this.holdCircleBg.fillCircle(centerX, centerY, radius + 3);
        this.holdCircleBg.lineStyle(thickness, 0xffffff, 0.25);
        this.holdCircleBg.strokeCircle(centerX, centerY, radius);
        this.holdCircleBg.setVisible(true);

        this.holdCircleArc.clear().setVisible(true);

        this.holdTween = this.scene.tweens.add({
            targets: this.holdProgress,
            value: 1,
            duration: HOLD_DURATION_MS,
            ease: 'Linear',
            onUpdate: () => {
                if (!this.isHoldingPot) return;
                let p = Phaser.Math.Clamp(this.holdProgress.value, 0, 1);
                let endAngle = startAngle + Phaser.Math.PI2 * p;
                let arcColor = p < 0.7 ? 0xCE93D8 : 0x4CAF50;

                this.holdCircleArc.clear();
                this.holdCircleArc.lineStyle(thickness, arcColor, 1);
                this.holdCircleArc.beginPath();
                this.holdCircleArc.arc(centerX, centerY, radius, startAngle, endAngle, false);
                this.holdCircleArc.strokePath();

                if (p > 0.02) {
                    let tipX = centerX + Math.cos(endAngle) * radius;
                    let tipY = centerY + Math.sin(endAngle) * radius;
                    this.holdCircleArc.fillStyle(0xffffff, 0.95);
                    this.holdCircleArc.fillCircle(tipX, tipY, 2);
                }
            }
        });

        this.holdTimer = this.scene.time.delayedCall(HOLD_DURATION_MS, () => {
            if (!this.isHoldingPot) return;
            this.holdTriggered = true;
            this.huyNhanGiuChau();

            if (!petSprite || !petSprite.active) return;
            if (petSprite.getData('isBusy')) {
                this.showToast('Thú cưng đang bận thực hiện Auto, hãy đợi xong nhé!');
                return;
            }
            this.openPetActionMenu(petSprite);
        });
    }

    // --- MENU THAO TÁC THÚ CƯNG: 1. ĐỔI PET | 2. CẤT PET ---
    createPetActionMenuUI() {
        const w = this.screenWidth;
        const h = this.screenHeight;

        this.petActionMenuContainer = this.scene.add.container(w / 2, h / 2)
            .setDepth(9991)
            .setScrollFactor(0)
            .setVisible(false);

        let overlay = this.scene.add.rectangle(0, 0, w, h, 0x000000, 0.55)
            .setInteractive()
            .setScrollFactor(0);

        let panel = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_WHITE, 1)
            .fillRoundedRect(-210, -145, 420, 290, 18);

        this.petActionMenuTitle = this.scene.add.text(0, -108, 'THAO TÁC THÚ CƯNG', {
            fontSize: '22px',
            fill: '#4A148C',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let btnSwapPetBg = this.scene.add.rectangle(0, -40, 320, 52, UI_COLORS.BTN_PURPLE, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnSwapPetText = this.scene.add.text(0, -40, '🔄 Đổi pet', {
            fontSize: '20px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnSwapPetBg.on('pointerdown', () => {
            let petSprite = this.targetPetSprite;
            this.closePetActionMenu(false);
            if (petSprite) {
                this.thucHienDoiThuCung(petSprite);
            }
        });

        let btnStorePetBg = this.scene.add.rectangle(0, 24, 320, 52, UI_COLORS.BTN_BLUE, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnStorePetText = this.scene.add.text(0, 24, '📦 Cất pet', {
            fontSize: '20px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnStorePetBg.on('pointerdown', () => {
            let petSprite = this.targetPetSprite;
            this.closePetActionMenu(true);
            if (petSprite) {
                this.thucHienCatThuCung(petSprite);
            }
        });

        let btnCloseBg = this.scene.add.rectangle(0, 96, 130, 38, UI_COLORS.BTN_RED, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnCloseText = this.scene.add.text(0, 96, 'Đóng', {
            fontSize: '16px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnCloseBg.on('pointerdown', () => {
            this.closePetActionMenu(true);
        });

        this.petActionMenuContainer.add([
            overlay, panel, this.petActionMenuTitle,
            btnSwapPetBg, btnSwapPetText,
            btnStorePetBg, btnStorePetText,
            btnCloseBg, btnCloseText
        ]);
    }

    openPetActionMenu(petSprite) {
        if (!petSprite || !petSprite.active) return;
        this.targetPetSprite = petSprite;

        let tang = (petSprite.getData('tang') || 0) + 1;
        let petId = petSprite.getData('petId');
        let cfg = PET_CATALOG.find(item => item.id === petId);
        let petName = petSprite.getData('petName') || (cfg ? cfg.name : 'Thú cưng');

        this.petActionMenuTitle.setText(`Tầng ${tang} - ${petName}`);
        this.scene.isUIOpen = true;
        this.petActionMenuContainer.setVisible(true);
    }

    closePetActionMenu(resetUIFlag = true) {
        if (this.petActionMenuContainer) {
            this.petActionMenuContainer.setVisible(false);
        }
        if (resetUIFlag) {
            this.targetPetSprite = null;
            this.scene.isUIOpen = false;
        }
    }

    thucHienCatThuCung(petSprite, silent = false) {
        if (!petSprite || !petSprite.active) return null;

        if (petSprite.getData('isBusy')) {
            this.showToast('Thú cưng đang bận thực hiện Auto, không thể cất lúc này!');
            return null;
        }

        let tang = petSprite.getData('tang');
        let petId = petSprite.getData('petId');
        let cfg = PET_CATALOG.find(item => item.id === petId);
        let petName = petSprite.getData('petName') || (cfg ? cfg.name : 'Thú cưng');

        let slot = this.danhSachPetSlot.find(s => s.tang === tang);
        if (slot) {
            slot.petSprite = null;
        }

        if (Array.isArray(this.scene.danhSachPet)) {
            this.scene.danhSachPet = this.scene.danhSachPet.filter(p => p !== petSprite);
        }

        petSprite.destroy();

        this.capNhatHieuUngTatCaOThuCung();

        if (!silent) {
            this.showToast(`📦 Đã cất ${petName} khỏi Tầng ${tang + 1}!`);
        }

        return slot || null;
    }

    thucHienDoiThuCung(petSprite) {
        if (!petSprite || !petSprite.active) return;

        if (petSprite.getData('isBusy')) {
            this.showToast('Thú cưng đang bận thực hiện Auto, không thể đổi lúc này!');
            this.scene.isUIOpen = false;
            return;
        }

        let currentPetId = petSprite.getData('petId');
        let ownedPets = this.layDanhSachThuCungDangSoHuu();
        let availablePetsToSwap = ownedPets.filter(p => p.deployedTang === null && p.id !== currentPetId);

        if (availablePetsToSwap.length === 0) {
            this.scene.isUIOpen = false;
            this.showToast('Không có thú cưng nào khác đang sở hữu và chưa được đặt để đổi!');
            return;
        }

        let slot = this.thucHienCatThuCung(petSprite, true);
        if (slot) {
            this.openPlacePetUI(slot, { mode: 'swap', excludePetId: currentPetId });
        } else {
            this.scene.isUIOpen = false;
        }
    }

    // =========================================================================
    // KHU VỰC QUẢN LÝ CHẬU CÂY & NÂNG CẤP
    // =========================================================================

    apDungCatDayChau(chau) {
        if (!chau || !chau.frame) return;
        let ratio = (this.bambooSettings && this.bambooSettings.chau_BottomCropRatio) || 0.14;
        let frameW = chau.frame.width;
        let frameH = chau.frame.height;
        let visibleH = Math.max(1, Math.round(frameH * (1 - ratio)));
        chau.setCrop(0, 0, frameW, visibleH);
    }

    formatSecondsToClock(totalSec) {
        let sec = Math.max(0, Math.ceil(totalSec));
        let m = Math.floor(sec / 60);
        let s = sec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    formatDurationLabel(totalSec) {
        if (!totalSec || totalSec <= 0) return 'Ngay lập tức';
        let mins = Math.floor(totalSec / 60);
        let secs = totalSec % 60;
        if (secs === 0) return `${mins} phút`;
        return `${mins} phút ${secs} giây`;
    }

    ganSuKienChau(chau) {
        chau.setInteractive({ useHandCursor: true });

        chau.on('pointerdown', (pointer) => {
            if (this.scene.isUIOpen || pointer.rightButtonDown()) return;
            if (chau.getData('isEmptySlot') || !chau.visible) return;
            this.batDauNhanGiuChau(chau);
        });

        chau.on('pointerup', () => {
            if (!this.isHoldingPot) return;
            let daDu1Giay = this.holdTriggered;
            this.huyNhanGiuChau();

            if (!daDu1Giay && !this.scene.isUIOpen && !chau.getData('isEmptySlot') && chau.visible) {
                this.xuLyClickBinhThuong(chau);
            }
        });

        chau.on('pointerout', () => {
            if (this.isHoldingPot && !this.holdTriggered) {
                this.huyNhanGiuChau();
            }
        });
    }

    xuLyClickBinhThuong(chau) {
        if (chau.getData('isUpgrading')) {
            let endTime = chau.getData('upgradeEndTime') || 0;
            let remainSec = Math.max(1, Math.ceil((endTime - Date.now()) / 1000));
            this.showToast(`🔨 Chậu đang nâng cấp, còn ${this.formatSecondsToClock(remainSec)}!`);
            return;
        }
        if (chau.getData('isEmptySlot') || !chau.visible) {
            this.openPlacePotUI(chau);
            return;
        }
        let tang = chau.getData('tang');
        let pet = this.scene.danhSachPet && this.scene.danhSachPet.find(p => p && p.active && p.getData('tang') === tang);

        // Nếu cây đã trưởng thành sẵn sàng thu hoạch
        if (chau.getData('sanSangThuHoach')) {
            if (pet && this.scene.farmingSystem && this.scene.farmingSystem.hienThiNutAuto) {
                this.scene.farmingSystem.hienThiNutAuto(chau, pet);
            }
            return;
        }

        // Nếu chậu đang có cây sinh trưởng
        if (chau.getData('daTrongCay')) {
            return;
        }

        // Chậu đang trống:
        // - Nếu tầng mây này CÓ PET -> hiện 2 lựa chọn: "Trồng cây" và "Auto trồng cây"
        // - Nếu tầng mây này KHÔNG CÓ PET -> chỉ mở túi hạt giống tự trồng bình thường (không hiện phần auto)
        if (pet) {
            this.openEmptyPotChoiceUI(chau);
        } else if (this.scene.farmingSystem && this.scene.farmingSystem.moTuiHatGiong) {
            this.scene.farmingSystem.moTuiHatGiong(chau, false);
        }
    }

    // --- GIAO DIỆN KHI BẤM VÀO CHẬU ĐANG TRỐNG (TRÊN TẦNG CÓ PET): TRỒNG CÂY | AUTO TRỒNG CÂY ---
    createEmptyPotChoiceUI() {
        const w = this.screenWidth;
        const h = this.screenHeight;

        this.emptyPotChoiceContainer = this.scene.add.container(w / 2, h / 2)
            .setDepth(9992)
            .setScrollFactor(0)
            .setVisible(false);

        let overlay = this.scene.add.rectangle(0, 0, w, h, 0x000000, 0.55)
            .setInteractive()
            .setScrollFactor(0);

        let panel = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_WHITE, 1)
            .fillRoundedRect(-215, -150, 430, 300, 18);

        this.emptyPotChoiceTitle = this.scene.add.text(0, -112, 'CHỌN CÁCH TRỒNG CÂY', {
            fontSize: '22px',
            fill: '#3E2723',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // 1. Nút Trồng cây (tự trồng 1 chậu đang chọn)
        let btnManualPlantBg = this.scene.add.rectangle(0, -44, 330, 52, UI_COLORS.BTN_GREEN, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnManualPlantText = this.scene.add.text(0, -44, '🌱 Trồng cây', {
            fontSize: '20px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnManualPlantBg.on('pointerdown', () => {
            let chau = this.targetChau;
            this.closeEmptyPotChoiceUI(false);
            if (chau && this.scene.farmingSystem && this.scene.farmingSystem.moTuiHatGiong) {
                this.scene.farmingSystem.moTuiHatGiong(chau, false);
            } else {
                this.scene.isUIOpen = false;
            }
        });

        // 2. Nút Auto trồng cây (trồng hàng loạt các chậu trống trên cùng 1 tầng mây)
        let btnAutoPlantBg = this.scene.add.rectangle(0, 22, 330, 52, UI_COLORS.BTN_PURPLE, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnAutoPlantText = this.scene.add.text(0, 22, '⚡ Auto trồng cây', {
            fontSize: '20px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnAutoPlantBg.on('pointerdown', () => {
            let chau = this.targetChau;
            this.closeEmptyPotChoiceUI(false);
            if (chau && this.scene.farmingSystem && this.scene.farmingSystem.moTuiHatGiong) {
                this.scene.farmingSystem.moTuiHatGiong(chau, true);
            } else {
                this.scene.isUIOpen = false;
            }
        });

        // Nút Đóng
        let btnCloseBg = this.scene.add.rectangle(0, 96, 130, 38, UI_COLORS.BTN_RED, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnCloseText = this.scene.add.text(0, 96, 'Đóng', {
            fontSize: '16px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnCloseBg.on('pointerdown', () => {
            this.closeEmptyPotChoiceUI(true);
        });

        this.emptyPotChoiceContainer.add([
            overlay, panel, this.emptyPotChoiceTitle,
            btnManualPlantBg, btnManualPlantText,
            btnAutoPlantBg, btnAutoPlantText,
            btnCloseBg, btnCloseText
        ]);
    }

    openEmptyPotChoiceUI(chau) {
        if (!chau || chau.getData('isEmptySlot') || !chau.visible) return;
        let tang = chau.getData('tang') || 0;
        if (!this.coThuCungTrenTang(tang)) {
            if (this.scene.farmingSystem && this.scene.farmingSystem.moTuiHatGiong) {
                this.scene.farmingSystem.moTuiHatGiong(chau, false);
            }
            return;
        }
        let viTri = (chau.getData('viTri') || 0) + 1;
        this.targetChau = chau;
        this.emptyPotChoiceTitle.setText(`Tầng ${tang + 1} - Chậu #${viTri}`);
        this.scene.isUIOpen = true;
        this.emptyPotChoiceContainer.setVisible(true);
    }

    closeEmptyPotChoiceUI(resetUIFlag = true) {
        if (this.emptyPotChoiceContainer) {
            this.emptyPotChoiceContainer.setVisible(false);
        }
        if (resetUIFlag) {
            this.targetChau = null;
            this.scene.isUIOpen = false;
        }
    }

    createHoldProgressCircle() {
        this.holdCircleBg = this.scene.add.graphics().setDepth(9500).setScrollFactor(0).setVisible(false);
        this.holdCircleArc = this.scene.add.graphics().setDepth(9501).setScrollFactor(0).setVisible(false);
    }

    layTamChauTrenManHinh(chau) {
        let localCenterX = 0;
        let localCenterY = -chau.height * (chau.originY - 0.5);

        let matrix = chau.getWorldTransformMatrix();
        let worldPoint = matrix.transformPoint(localCenterX, localCenterY);

        let cam = this.scene.cameras.main;
        let screenX = (worldPoint.x - cam.scrollX) * cam.zoom;
        let screenY = (worldPoint.y - cam.scrollY) * cam.zoom;

        return { x: screenX, y: screenY };
    }

    batDauNhanGiuChau(chau) {
        this.huyNhanGiuChau();

        this.isHoldingPot = true;
        this.holdTriggered = false;
        this.holdProgress.value = 0;

        let tamChau = this.layTamChauTrenManHinh(chau);

        let centerX = tamChau.x + 0;
        let centerY = tamChau.y - 54;
        let radius = 14;
        let thickness = 3.5;
        let startAngle = Phaser.Math.DegToRad(-90);

        this.holdCircleBg.clear();
        this.holdCircleBg.fillStyle(0x1b1b1b, 0.78);
        this.holdCircleBg.fillCircle(centerX, centerY, radius + 3);
        this.holdCircleBg.lineStyle(thickness, 0xffffff, 0.25);
        this.holdCircleBg.strokeCircle(centerX, centerY, radius);
        this.holdCircleBg.setVisible(true);

        this.holdCircleArc.clear().setVisible(true);

        this.holdTween = this.scene.tweens.add({
            targets: this.holdProgress,
            value: 1,
            duration: HOLD_DURATION_MS,
            ease: 'Linear',
            onUpdate: () => {
                if (!this.isHoldingPot) return;
                let p = Phaser.Math.Clamp(this.holdProgress.value, 0, 1);
                let endAngle = startAngle + Phaser.Math.PI2 * p;
                let arcColor = p < 0.7 ? 0xFFB300 : 0x4CAF50;

                this.holdCircleArc.clear();
                this.holdCircleArc.lineStyle(thickness, arcColor, 1);
                this.holdCircleArc.beginPath();
                this.holdCircleArc.arc(centerX, centerY, radius, startAngle, endAngle, false);
                this.holdCircleArc.strokePath();

                if (p > 0.02) {
                    let tipX = centerX + Math.cos(endAngle) * radius;
                    let tipY = centerY + Math.sin(endAngle) * radius;
                    this.holdCircleArc.fillStyle(0xffffff, 0.95);
                    this.holdCircleArc.fillCircle(tipX, tipY, 2);
                }
            }
        });

        this.holdTimer = this.scene.time.delayedCall(HOLD_DURATION_MS, () => {
            if (!this.isHoldingPot) return;
            this.holdTriggered = true;
            this.huyNhanGiuChau();
            if (chau.getData('isUpgrading')) {
                let endTime = chau.getData('upgradeEndTime') || 0;
                let remainSec = Math.max(1, Math.ceil((endTime - Date.now()) / 1000));
                this.showToast(`🔨 Chậu đang nâng cấp, còn ${this.formatSecondsToClock(remainSec)}!`);
                return;
            }
            this.openPotActionMenu(chau);
        });
    }

    huyNhanGiuChau() {
        this.isHoldingPot = false;
        if (this.holdTimer) {
            this.holdTimer.remove(false);
            this.holdTimer = null;
        }
        if (this.holdTween) {
            this.holdTween.stop();
            this.holdTween = null;
        }
        this.holdProgress.value = 0;
        if (this.holdCircleBg) this.holdCircleBg.setVisible(false);
        if (this.holdCircleArc) this.holdCircleArc.clear().setVisible(false);
    }

    // --- MENU 3 PHẦN: 1. TRỒNG CÂY | 2. NÂNG CẤP | 3. GỠ CHẬU ---
    createPotActionMenuUI() {
        const w = this.screenWidth;
        const h = this.screenHeight;

        this.actionMenuContainer = this.scene.add.container(w / 2, h / 2)
            .setDepth(9990)
            .setScrollFactor(0)
            .setVisible(false);

        let overlay = this.scene.add.rectangle(0, 0, w, h, 0x000000, 0.55)
            .setInteractive()
            .setScrollFactor(0);

        let panel = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_WHITE, 1)
            .fillRoundedRect(-215, -165, 430, 330, 18);

        this.actionMenuTitle = this.scene.add.text(0, -130, 'CHỌN THAO TÁC', {
            fontSize: '23px',
            fill: '#3E2723',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // 1. Nút Trồng cây
        let btnPlantBg = this.scene.add.rectangle(0, -68, 330, 52, UI_COLORS.BTN_GREEN, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnPlantText = this.scene.add.text(0, -68, '🌱 1. Trồng cây', {
            fontSize: '20px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnPlantBg.on('pointerdown', () => {
            let chau = this.targetChau;
            if (!chau) return;
            if (chau.getData('isUpgrading')) {
                this.closePotActionMenu(true);
                this.showToast('Chậu đang nâng cấp, không thể trồng cây lúc này!');
                return;
            }
            if (!this.coTheTrongCayVaoChau(chau)) {
                this.closePotActionMenu(true);
                this.showToast('Chậu này đang có cây, hãy thu hoạch trước khi trồng cây mới!');
                return;
            }
            this.closePotActionMenu(false);
            let tang = chau.getData('tang') || 0;
            if (this.coThuCungTrenTang(tang)) {
                this.openEmptyPotChoiceUI(chau);
            } else if (this.scene.farmingSystem && this.scene.farmingSystem.moTuiHatGiong) {
                this.scene.farmingSystem.moTuiHatGiong(chau, false);
            }
        });

        // 2. Nút Nâng cấp
        let btnUpgradeBg = this.scene.add.rectangle(0, -6, 330, 52, UI_COLORS.BTN_ORANGE, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnUpgradeText = this.scene.add.text(0, -6, '⬆️ 2. Nâng cấp', {
            fontSize: '20px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnUpgradeBg.on('pointerdown', () => {
            let chau = this.targetChau;
            if (!chau) return;
            if (chau.getData('isUpgrading')) {
                this.closePotActionMenu(true);
                this.showToast('Chậu này đang trong quá trình nâng cấp!');
                return;
            }
            if (!this.coTheNangCapChau(chau)) {
                this.closePotActionMenu(true);
                this.showToast('Cần đợi cây sinh trưởng xong và thu hoạch trước khi nâng cấp!');
                return;
            }
            this.closePotActionMenu(false);
            this.openUpgradeUI(chau);
        });

        // 3. Nút Gỡ chậu
        let btnRemoveBg = this.scene.add.rectangle(0, 56, 330, 52, UI_COLORS.BTN_BLUE, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnRemoveText = this.scene.add.text(0, 56, '📦 3. Gỡ chậu', {
            fontSize: '20px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnRemoveBg.on('pointerdown', () => {
            let chau = this.targetChau;
            this.closePotActionMenu(true);
            if (chau) {
                this.thucHienGoChau(chau);
            }
        });

        // Nút Đóng menu
        let btnCloseBg = this.scene.add.rectangle(0, 126, 130, 38, UI_COLORS.BTN_RED, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let btnCloseText = this.scene.add.text(0, 126, 'Đóng', {
            fontSize: '16px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnCloseBg.on('pointerdown', () => {
            this.closePotActionMenu(true);
        });

        this.actionMenuContainer.add([
            overlay, panel, this.actionMenuTitle,
            btnPlantBg, btnPlantText,
            btnUpgradeBg, btnUpgradeText,
            btnRemoveBg, btnRemoveText,
            btnCloseBg, btnCloseText
        ]);
    }

    openPotActionMenu(chau) {
        if (!chau || chau.getData('isEmptySlot') || !chau.visible) return;
        if (chau.getData('isUpgrading')) {
            this.showToast('Chậu đang được nâng cấp!');
            return;
        }
        this.targetChau = chau;
        let capHienTai = chau.getData('loaiChau') || 0;
        let info = POT_UPGRADE_CONFIG[capHienTai] || POT_UPGRADE_CONFIG[0];
        let tang = chau.getData('tang') || 0;
        let viTri = (chau.getData('viTri') || 0) + 1;

        this.actionMenuTitle.setText(`Tầng ${tang + 1} - Chậu #${viTri} (${info.name})`);
        this.scene.isUIOpen = true;
        this.actionMenuContainer.setVisible(true);
    }

    closePotActionMenu(resetUIFlag = true) {
        if (this.actionMenuContainer) {
            this.actionMenuContainer.setVisible(false);
        }
        if (resetUIFlag) {
            this.targetChau = null;
            this.scene.isUIOpen = false;
        }
    }

    // --- GỠ CHẬU VÀO KHO & TẠO HIỆU ỨNG ĐỐM SÁNG PHÉP THUẬT TRÊN Ô TRỐNG ---
    thucHienGoChau(chau) {
        if (!chau || chau.getData('isEmptySlot')) return;

        if (chau.getData('isUpgrading')) {
            this.showToast('Không thể gỡ chậu khi đang nâng cấp!');
            return;
        }

        if (chau.getData('daTrongCay')) {
            this.showToast('Cần thu hoạch hoặc nhổ cây trước khi gỡ chậu!');
            return;
        }

        let loaiChau = chau.getData('loaiChau') || 0;
        let cfg = POT_UPGRADE_CONFIG[loaiChau] || POT_UPGRADE_CONFIG[0];

        this.themChauVaoKho(loaiChau);

        chau.setData('isEmptySlot', true);
        chau.setVisible(false);
        chau.disableInteractive();

        let emptySlotHit = chau.getData('emptySlotHit');
        if (emptySlotHit) {
            emptySlotHit.setInteractive({ useHandCursor: true });
        }

        this.batDauHieuUngKhoiMay(chau);
        this.showToast(`Đã gỡ ${cfg.name} vào kho! Bấm ô trống để đặt chậu.`);
    }

    damBaoKhoChau() {
        if (!Array.isArray(this.scene.tuiChau)) {
            this.scene.tuiChau = POT_UPGRADE_CONFIG.map(() => 0);
        }
        return this.scene.tuiChau;
    }

    themChauVaoKho(loaiChau) {
        let kho = this.damBaoKhoChau();
        kho[loaiChau] = (kho[loaiChau] || 0) + 1;
    }

    layDanhSachChauTrongKho() {
        let kho = this.damBaoKhoChau();
        let result = [];
        kho.forEach((count, loaiChau) => {
            if ((count || 0) > 0) {
                let cfg = POT_UPGRADE_CONFIG[loaiChau] || POT_UPGRADE_CONFIG[0];
                result.push({
                    loaiChau: loaiChau,
                    name: cfg.name,
                    frame: cfg.frame,
                    count: count
                });
            }
        });
        return result;
    }

    demSoChauTrongKho(loaiCanDem) {
        let kho = this.damBaoKhoChau();
        return kho[loaiCanDem] || 0;
    }

    truChauTrongKho(loaiChau, soLuong = 1) {
        let kho = this.damBaoKhoChau();
        let hienTai = kho[loaiChau] || 0;
        if (hienTai < soLuong) return false;
        kho[loaiChau] = Math.max(0, hienTai - soLuong);
        return true;
    }

    batDauHieuUngKhoiMay(chau) {
        this.dungHieuUngKhoiMay(chau);
        if (!chau || !chau.getData('isEmptySlot') || !this.scene || !this.scene.add) return;

        let slotX = chau.x;
        let slotY = chau.y - 42;

        let auraRing = this.scene.add.graphics();
        auraRing.lineStyle(2, 0xFFE082, 0.75);
        auraRing.strokeEllipse(0, 0, 56, 22);
        auraRing.fillStyle(0xFFF8E1, 0.16);
        auraRing.fillEllipse(0, 0, 56, 22);
        auraRing.setPosition(slotX, slotY + 12);
        auraRing.setDepth(chau.depth + 0.05);
        this.add(auraRing);

        let auraTween = this.scene.tweens.add({
            targets: auraRing,
            scaleX: { from: 0.9, to: 1.12 },
            scaleY: { from: 0.9, to: 1.12 },
            alpha: { from: 0.85, to: 0.35 },
            duration: 950,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        const spawnSparkle = () => {
            if (!chau || !chau.getData('isEmptySlot') || !this.scene || !this.scene.add) return;

            let startX = chau.x + Phaser.Math.Between(-20, 20);
            let startY = chau.y - Phaser.Math.Between(22, 38);
            let size = Phaser.Math.Between(4, 7);
            let palette = [0xFFD54F, 0x80DEEA, 0xFFFFFF, 0xFFCC80];
            let color = Phaser.Utils.Array.GetRandom(palette);

            let spark = this.scene.add.graphics();
            spark.fillStyle(color, 0.95);
            spark.beginPath();
            spark.moveTo(0, -size * 1.4);
            spark.lineTo(size * 0.45, -size * 0.45);
            spark.lineTo(size * 1.4, 0);
            spark.lineTo(size * 0.45, size * 0.45);
            spark.lineTo(0, size * 1.4);
            spark.lineTo(-size * 0.45, size * 0.45);
            spark.lineTo(-size * 1.4, 0);
            spark.lineTo(-size * 0.45, -size * 0.45);
            spark.closePath();
            spark.fillPath();

            spark.setPosition(startX, startY);
            spark.setDepth(chau.depth + 0.15);
            spark.setScale(0.3);
            spark.setAlpha(0);
            this.add(spark);

            let driftX = startX + Phaser.Math.Between(-16, 16);
            let targetY = startY - Phaser.Math.Between(28, 46);
            let duration = Phaser.Math.Between(1000, 1450);

            this.scene.tweens.add({
                targets: spark,
                x: driftX,
                y: targetY,
                angle: Phaser.Math.Between(-140, 140),
                scale: { from: 0.35, to: Phaser.Math.FloatBetween(0.9, 1.35) },
                alpha: { from: 0.95, to: 0 },
                duration: duration,
                ease: 'Cubic.easeOut',
                onComplete: () => {
                    if (spark && spark.active) spark.destroy();
                }
            });
        };

        const spawnShimmerWisp = () => {
            if (!chau || !chau.getData('isEmptySlot') || !this.scene || !this.scene.add) return;

            let dir = Phaser.Math.RND.sign();
            let startX = chau.x - dir * Phaser.Math.Between(10, 18);
            let startY = chau.y - Phaser.Math.Between(26, 40);

            let wisp = this.scene.add.graphics();
            wisp.fillStyle(0xE0F7FA, 0.45);
            wisp.fillEllipse(0, 0, Phaser.Math.Between(22, 32), Phaser.Math.Between(6, 9));
            wisp.setPosition(startX, startY);
            wisp.setDepth(chau.depth + 0.08);
            wisp.setAlpha(0);
            this.add(wisp);

            this.scene.tweens.add({
                targets: wisp,
                x: startX + dir * Phaser.Math.Between(18, 28),
                y: startY - Phaser.Math.Between(8, 16),
                alpha: { from: 0.5, to: 0 },
                scaleX: { from: 0.8, to: 1.25 },
                duration: 1200,
                ease: 'Sine.easeOut',
                onComplete: () => {
                    if (wisp && wisp.active) wisp.destroy();
                }
            });
        };

        spawnSparkle();
        spawnShimmerWisp();
        this.scene.time.delayedCall(220, spawnSparkle);

        let timer = this.scene.time.addEvent({
            delay: 420,
            callback: () => {
                spawnSparkle();
                if (Phaser.Math.Between(0, 1) === 0) {
                    spawnShimmerWisp();
                }
            },
            loop: true
        });

        chau.setData('smokeTimer', timer);
        chau.setData('emptyAuraRing', auraRing);
        chau.setData('emptyAuraTween', auraTween);
    }

    dungHieuUngKhoiMay(chau) {
        if (!chau) return;

        let timer = chau.getData('smokeTimer');
        if (timer) {
            timer.remove(false);
            chau.setData('smokeTimer', null);
        }

        let auraTween = chau.getData('emptyAuraTween');
        if (auraTween) {
            auraTween.stop();
            chau.setData('emptyAuraTween', null);
        }

        let auraRing = chau.getData('emptyAuraRing');
        if (auraRing) {
            if (auraRing.active) auraRing.destroy();
            chau.setData('emptyAuraRing', null);
        }
    }

    // --- GIAO DIỆN ĐẶT CHẬU KHI BẤM VÀO Ô TRỐNG ---
    createPlacePotUI() {
        const w = this.screenWidth;
        const h = this.screenHeight;

        this.placePotContainer = this.scene.add.container(w / 2, h / 2)
            .setDepth(9995)
            .setScrollFactor(0)
            .setVisible(false);

        let overlay = this.scene.add.rectangle(0, 0, w, h, 0x000000, 0.62)
            .setInteractive()
            .setScrollFactor(0);

        let bg = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_WHITE, 1)
            .fillRoundedRect(-260, -210, 520, 420, 20);

        this.placePotTitle = this.scene.add.text(0, -172, 'ĐẶT CHẬU VÀO Ô TRỐNG', {
            fontSize: '24px',
            fill: '#3E2723',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let closeBtn = this.scene.add.rectangle(0, 172, 160, 44, UI_COLORS.BTN_RED, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let closeTxt = this.scene.add.text(0, 172, 'Đóng', {
            fontSize: '18px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        closeBtn.on('pointerdown', () => this.closePlacePotUI());

        this.placePotContainer.add([overlay, bg, this.placePotTitle, closeBtn, closeTxt]);
        this.placePotContentGroup = this.scene.add.group();
    }

    openPlacePotUI(chau) {
        if (!chau || !chau.getData('isEmptySlot')) return;
        this.targetChau = chau;
        this.scene.isUIOpen = true;
        this.refreshPlacePotUI();
        this.placePotContainer.setVisible(true);
    }

    closePlacePotUI() {
        if (this.placePotContainer) {
            this.placePotContainer.setVisible(false);
        }
        this.targetChau = null;
        this.scene.isUIOpen = false;
    }

    refreshPlacePotUI() {
        this.placePotContentGroup.clear(true, true);

        if (!this.targetChau) return;
        let tang = (this.targetChau.getData('tang') || 0) + 1;
        let viTri = (this.targetChau.getData('viTri') || 0) + 1;
        this.placePotTitle.setText(`Đặt chậu - Tầng ${tang} (#${viTri})`);

        let potsInBag = this.layDanhSachChauTrongKho();

        if (potsInBag.length === 0) {
            let emptyMsg = this.scene.add.text(0, -10, 'Kho của bạn hiện không có chậu nào.\nHãy gỡ chậu khác hoặc nhận thêm chậu.', {
                fontSize: '18px',
                fill: '#666666',
                align: 'center'
            }).setOrigin(0.5);
            this.placePotContentGroup.add(emptyMsg);
            this.placePotContainer.add(emptyMsg);
            return;
        }

        let startY = -105;
        let rowHeight = 68;

        potsInBag.slice(0, 4).forEach((potItem, index) => {
            let y = startY + index * rowHeight;
            let cfg = POT_UPGRADE_CONFIG[potItem.loaiChau] || POT_UPGRADE_CONFIG[0];

            let rowBg = this.scene.add.graphics()
                .fillStyle(UI_COLORS.BG_CREAM, 1)
                .fillRoundedRect(-220, y - 26, 440, 54, 12);

            let icon = this.scene.add.sprite(-180, y, 'chau', cfg.frame).setScale(0.55);
            let label = this.scene.add.text(-140, y, `${cfg.name} (x${potItem.count})`, {
                fontSize: '18px',
                fill: '#3E2723',
                fontStyle: 'bold'
            }).setOrigin(0, 0.5);

            let btnPlace = this.scene.add.rectangle(150, y, 105, 38, UI_COLORS.BTN_GREEN, 1)
                .setInteractive({ useHandCursor: true })
                .setScrollFactor(0);
            let btnPlaceTxt = this.scene.add.text(150, y, 'Đặt chậu', {
                fontSize: '16px',
                fill: '#ffffff',
                fontStyle: 'bold'
            }).setOrigin(0.5);

            btnPlace.on('pointerdown', () => {
                this.thucHienDatChau(potItem.loaiChau);
            });

            let rowItems = [rowBg, icon, label, btnPlace, btnPlaceTxt];
            this.placePotContentGroup.addMultiple(rowItems);
            this.placePotContainer.add(rowItems);
        });
    }

    thucHienDatChau(loaiChau) {
        if (!this.targetChau || !this.targetChau.getData('isEmptySlot')) return;
        if (!this.truChauTrongKho(loaiChau, 1)) {
            this.showToast('Không đủ chậu trong kho!');
            this.refreshPlacePotUI();
            return;
        }

        let cfg = POT_UPGRADE_CONFIG[loaiChau] || POT_UPGRADE_CONFIG[0];
        let chau = this.targetChau;

        this.dungHieuUngKhoiMay(chau);

        chau.setData('isEmptySlot', false);
        chau.setData('loaiChau', loaiChau);
        chau.setData('daTrongCay', false);
        chau.setData('isUpgrading', false);
        chau.setFrame(cfg.frame);
        this.apDungCatDayChau(chau);
        chau.setVisible(true);
        chau.setInteractive({ useHandCursor: true });

        let emptySlotHit = chau.getData('emptySlotHit');
        if (emptySlotHit) {
            emptySlotHit.disableInteractive();
        }

        this.closePlacePotUI();
        this.showToast(`Đã đặt ${cfg.name}!`);
    }

    // --- GIAO DIỆN NÂNG CẤP CHẬU ---
    createUpgradeUI() {
        const w = this.screenWidth;
        const h = this.screenHeight;

        this.upgradeContainer = this.scene.add.container(w / 2, h / 2)
            .setDepth(9999)
            .setScrollFactor(0)
            .setVisible(false);

        let overlay = this.scene.add.rectangle(0, 0, w, h, 0x000000, 0.7)
            .setInteractive()
            .setScrollFactor(0);

        let bg = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_WHITE, 1)
            .fillRoundedRect(-290, -290, 580, 580, 20);

        this.upgradeTitleText = this.scene.add.text(0, -250, 'NÂNG CẤP CHẬU', {
            fontSize: '28px',
            fill: '#8B4513',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let closeHit = this.scene.add.rectangle(0, 245, 180, 48, UI_COLORS.BTN_RED, 1)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);
        let closeText = this.scene.add.text(0, 245, 'Đóng', {
            fontSize: '20px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        closeHit.on('pointerdown', () => {
            this.closeUpgradeUI();
        });

        this.upgradeContainer.add([overlay, bg, this.upgradeTitleText, closeHit, closeText]);
        this.upgradeContentGroup = this.scene.add.group();
    }

    openUpgradeUI(chau) {
        if (!chau || !this.coTheNangCapChau(chau)) {
            this.showToast('Cần đợi cây sinh trưởng xong và thu hoạch trước khi nâng cấp!');
            return;
        }
        this.targetChau = chau;
        this.scene.isUIOpen = true;
        this.refreshUpgradeUI();
        this.upgradeContainer.setVisible(true);
    }

    closeUpgradeUI() {
        if (this.upgradeContainer) {
            this.upgradeContainer.setVisible(false);
        }
        this.targetChau = null;
        this.scene.isUIOpen = false;
    }

    refreshUpgradeUI() {
        this.upgradeContentGroup.clear(true, true);

        if (!this.targetChau) return;

        let currentLevel = this.targetChau.getData('loaiChau') || 0;
        let currentCfg = POT_UPGRADE_CONFIG[currentLevel] || POT_UPGRADE_CONFIG[0];
        let nextLevel = currentLevel + 1;
        let nextCfg = POT_UPGRADE_CONFIG[nextLevel];

        let manhKimLoai = this.getMetalShards();
        let soDau = this.scene.soDau || 0;

        let resText = this.scene.add.text(0, -205, `Đang có: ${soDau} Đậu  |  ${manhKimLoai} Mảnh Kim Loại`, {
            fontSize: '17px',
            fill: '#222222',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let levelBox = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_CREAM, 1)
            .fillRoundedRect(-250, -170, 500, 120, 15);

        let curSprite = this.scene.add.sprite(-180, -110, 'chau', currentCfg.frame).setScale(0.75);
        let curLevelText = this.scene.add.text(-120, -135, `Cấp hiện tại: Lv.${currentLevel + 1} (${currentCfg.name})`, {
            fontSize: '18px',
            fill: '#5D4037',
            fontStyle: 'bold'
        });

        this.upgradeContentGroup.addMultiple([resText, levelBox, curSprite, curLevelText]);
        this.upgradeContainer.add([resText, levelBox, curSprite, curLevelText]);

        if (!nextCfg) {
            let maxText = this.scene.add.text(0, 30, 'Chậu đã đạt cấp độ tối đa!', {
                fontSize: '24px',
                fill: '#2E7D32',
                fontStyle: 'bold'
            }).setOrigin(0.5);
            this.upgradeContentGroup.add(maxText);
            this.upgradeContainer.add(maxText);
            return;
        }

        let nextLevelText = this.scene.add.text(-120, -100, `Cấp tiếp theo: Lv.${nextLevel + 1} (${nextCfg.name})`, {
            fontSize: '18px',
            fill: '#1565C0',
            fontStyle: 'bold'
        });

        let reqBox = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_CREAM, 1)
            .fillRoundedRect(-250, -30, 500, 220, 15);

        let reqHeader = this.scene.add.text(-225, -15, 'Nguyên liệu & thời gian yêu cầu:', {
            fontSize: '19px',
            fill: '#3E2723',
            fontStyle: 'bold'
        });

        let enoughBeans = soDau >= nextCfg.costDau;
        let enoughShards = nextCfg.costManh === 0 || manhKimLoai >= nextCfg.costManh;

        let reqPotCount = nextCfg.reqChauId !== null ? this.demSoChauTrongKho(nextCfg.reqChauId) : 0;
        let reqPotName = nextCfg.reqChauId !== null ? POT_UPGRADE_CONFIG[nextCfg.reqChauId].name : '';
        let enoughPots = nextCfg.reqChauId === null || reqPotCount >= nextCfg.reqChauCount;

        let line1 = this.scene.add.text(-225, 20,
            `- Đậu: ${soDau}/${nextCfg.costDau}`,
            { fontSize: '17px', fill: enoughBeans ? '#2E7D32' : '#D32F2F', fontStyle: 'bold' }
        );

        let line2 = this.scene.add.text(-225, 48,
            nextCfg.costManh > 0
                ? `- Mảnh Kim Loại: ${manhKimLoai}/${nextCfg.costManh}`
                : `- Mảnh Kim Loại: Không yêu cầu`,
            { fontSize: '17px', fill: enoughShards ? '#2E7D32' : '#D32F2F', fontStyle: 'bold' }
        );

        let line3 = this.scene.add.text(-225, 76,
            nextCfg.reqChauId !== null
                ? `- Chậu ${reqPotName} trong kho: ${reqPotCount}/${nextCfg.reqChauCount}`
                : `- Chậu nguyên liệu: Không yêu cầu`,
            { fontSize: '17px', fill: enoughPots ? '#2E7D32' : '#D32F2F', fontStyle: 'bold' }
        );

        let line4 = this.scene.add.text(-225, 104,
            `⏱️ Thời gian nâng cấp: ${this.formatDurationLabel(nextCfg.upgradeTimeSec)}`,
            { fontSize: '17px', fill: '#E65100', fontStyle: 'bold' }
        );

        let canUpgrade = enoughBeans && enoughShards && enoughPots;
        let btnColor = canUpgrade ? UI_COLORS.BTN_GREEN : UI_COLORS.BTN_GREY;

        let btnUpgrade = this.scene.add.rectangle(135, 152, 180, 48, btnColor, 1)
            .setInteractive({ useHandCursor: canUpgrade })
            .setScrollFactor(0);
        let btnUpgradeLabel = this.scene.add.text(135, 152, 'NÂNG CẤP', {
            fontSize: '19px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btnUpgrade.on('pointerdown', () => {
            if (!canUpgrade) {
                this.showToast('Chưa đủ nguyên liệu hoặc chậu trong kho!');
                return;
            }
            this.thucHienNangCap(nextCfg);
        });

        let items = [nextLevelText, reqBox, reqHeader, line1, line2, line3, line4, btnUpgrade, btnUpgradeLabel];
        this.upgradeContentGroup.addMultiple(items);
        this.upgradeContainer.add(items);
    }

    coTheTrongCayVaoChau(chau) {
        if (!chau) return false;
        if (chau.getData('isEmptySlot') || !chau.visible) return false;
        if (chau.getData('isUpgrading')) return false;

        let daTrongCay = Boolean(chau.getData('daTrongCay'));
        let sanSangThuHoach = Boolean(chau.getData('sanSangThuHoach'));
        let caySprite = chau.getData('caySprite') || chau.getData('treeSprite') || chau.getData('plant');
        let coCayTrenChau = Boolean(caySprite && caySprite.active);

        if (daTrongCay || sanSangThuHoach || coCayTrenChau) {
            return false;
        }
        return true;
    }

    coTheNangCapChau(chau) {
        if (!chau) return false;
        if (chau.getData('isUpgrading')) return false;

        let daTrongCay = Boolean(chau.getData('daTrongCay'));
        let sanSangThuHoach = Boolean(chau.getData('sanSangThuHoach'));
        let caySprite = chau.getData('caySprite') || chau.getData('treeSprite') || chau.getData('plant');
        let coCayTrenChau = Boolean(caySprite && caySprite.active);

        if (daTrongCay || sanSangThuHoach || coCayTrenChau) {
            return false;
        }
        return true;
    }

    thucHienNangCap(nextCfg) {
        if (!this.targetChau) return;
        let chau = this.targetChau;

        if (!this.coTheNangCapChau(chau)) {
            this.showToast('Cần đợi cây sinh trưởng xong và thu hoạch trước khi nâng cấp!');
            this.refreshUpgradeUI();
            return;
        }

        if (nextCfg.reqChauId !== null && nextCfg.reqChauCount > 0) {
            let daTruChauTrongKho = this.truChauTrongKho(nextCfg.reqChauId, nextCfg.reqChauCount);
            if (!daTruChauTrongKho) {
                this.showToast('Không đủ chậu cùng loại trong kho!');
                this.refreshUpgradeUI();
                return;
            }
        }

        this.scene.soDau -= nextCfg.costDau;
        if (nextCfg.costManh > 0) {
            this.deductMetalShards(nextCfg.costManh);
        }

        this.closeUpgradeUI();

        let durationSec = nextCfg.upgradeTimeSec || 0;
        if (durationSec <= 0) {
            this.hoanThanhNangCapChau(chau, nextCfg);
            return;
        }

        this.batDauQuaTrinhNangCapChau(chau, nextCfg, durationSec);
    }

    batDauQuaTrinhNangCapChau(chau, nextCfg, durationSec) {
        this.dungHieuUngNangCapChau(chau);

        let durationMs = durationSec * 1000;
        let endTime = Date.now() + durationMs;

        chau.setData('isUpgrading', true);
        chau.setData('upgradeTargetCfg', nextCfg);
        chau.setData('upgradeEndTime', endTime);

        let potX = chau.x;
        let potY = chau.y;

        let hammerIcon = this.scene.add.text(potX + 26, potY - 68, '🔨', {
            fontSize: '36px'
        }).setOrigin(0.85, 0.85).setDepth(chau.depth + 0.35);
        hammerIcon.setAngle(25);
        this.add(hammerIcon);

        let hammerTween = this.scene.tweens.add({
            targets: hammerIcon,
            angle: { from: 32, to: -48 },
            x: { from: potX + 28, to: potX + 10 },
            y: { from: potY - 72, to: potY - 40 },
            duration: 260,
            yoyo: true,
            repeat: -1,
            ease: 'Quad.easeIn',
            onYoyo: () => {
                if (!chau || !chau.active || !chau.getData('isUpgrading')) return;
                this.taoHieuUngTiaLuaBuaDap(chau);

                this.scene.tweens.add({
                    targets: chau,
                    scaleY: chau.scaleX * 0.9,
                    duration: 70,
                    yoyo: true,
                    ease: 'Quad.easeOut'
                });
            }
        });

        let timerBg = this.scene.add.graphics().setDepth(chau.depth + 0.3);
        timerBg.fillStyle(0x212121, 0.82);
        timerBg.fillRoundedRect(-44, -14, 88, 26, 8);
        timerBg.lineStyle(1.5, 0xFFD54F, 0.9);
        timerBg.strokeRoundedRect(-44, -14, 88, 26, 8);
        timerBg.setPosition(potX, potY - 96);
        this.add(timerBg);

        let timerText = this.scene.add.text(potX, potY - 96, this.formatSecondsToClock(durationSec), {
            fontSize: '15px',
            fill: '#FFD54F',
            fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(chau.depth + 0.32);
        this.add(timerText);

        let countdownEvent = this.scene.time.addEvent({
            delay: 250,
            loop: true,
            callback: () => {
                if (!chau || !chau.active || !chau.getData('isUpgrading')) {
                    this.dungHieuUngNangCapChau(chau);
                    return;
                }

                let remainMs = endTime - Date.now();
                if (remainMs <= 0) {
                    this.hoanThanhNangCapChau(chau, nextCfg);
                } else if (timerText && timerText.active) {
                    let remainSec = Math.ceil(remainMs / 1000);
                    timerText.setText(this.formatSecondsToClock(remainSec));
                }
            }
        });

        chau.setData('upgradeHammerIcon', hammerIcon);
        chau.setData('upgradeHammerTween', hammerTween);
        chau.setData('upgradeTimerBg', timerBg);
        chau.setData('upgradeTimerText', timerText);
        chau.setData('upgradeCountdownEvent', countdownEvent);

        this.showToast(`🔨 Bắt đầu nâng cấp lên ${nextCfg.name} (${this.formatDurationLabel(durationSec)})!`);
    }

    taoHieuUngTiaLuaBuaDap(chau) {
        if (!chau || !this.scene || !this.scene.add) return;

        let impactX = chau.x;
        let impactY = chau.y - 34;
        let sparkColors = [0xFFD54F, 0xFF8A65, 0xFFF59D];

        for (let i = 0; i < 4; i++) {
            let spark = this.scene.add.circle(
                impactX + Phaser.Math.Between(-6, 6),
                impactY + Phaser.Math.Between(-4, 4),
                Phaser.Math.Between(2, 4),
                Phaser.Utils.Array.GetRandom(sparkColors),
                1
            ).setDepth(chau.depth + 0.4);
            this.add(spark);

            this.scene.tweens.add({
                targets: spark,
                x: spark.x + Phaser.Math.Between(-24, 24),
                y: spark.y - Phaser.Math.Between(12, 28),
                alpha: 0,
                scale: 0.2,
                duration: 240,
                ease: 'Cubic.easeOut',
                onComplete: () => {
                    if (spark && spark.active) spark.destroy();
                }
            });
        }
    }

    hoanThanhNangCapChau(chau, nextCfg) {
        if (!chau || !nextCfg) return;

        this.dungHieuUngNangCapChau(chau);

        chau.setData('isUpgrading', false);
        chau.setData('upgradeTargetCfg', null);
        chau.setData('upgradeEndTime', 0);
        chau.setData('loaiChau', nextCfg.id);
        chau.setFrame(nextCfg.frame);
        this.apDungCatDayChau(chau);

        this.scene.tweens.add({
            targets: chau,
            scaleX: chau.scaleX * 1.15,
            scaleY: chau.scaleY * 1.15,
            duration: 160,
            yoyo: true,
            ease: 'Back.easeOut'
        });

        this.showToast(`✨ Đã nâng cấp xong ${nextCfg.name} (Lv.${nextCfg.id + 1})!`);
    }

    dungHieuUngNangCapChau(chau) {
        if (!chau) return;

        let countdownEvent = chau.getData('upgradeCountdownEvent');
        if (countdownEvent) {
            countdownEvent.remove(false);
            chau.setData('upgradeCountdownEvent', null);
        }

        let hammerTween = chau.getData('upgradeHammerTween');
        if (hammerTween) {
            hammerTween.stop();
            chau.setData('upgradeHammerTween', null);
        }

        let hammerIcon = chau.getData('upgradeHammerIcon');
        if (hammerIcon) {
            if (hammerIcon.active) hammerIcon.destroy();
            chau.setData('upgradeHammerIcon', null);
        }

        let timerBg = chau.getData('upgradeTimerBg');
        if (timerBg) {
            if (timerBg.active) timerBg.destroy();
            chau.setData('upgradeTimerBg', null);
        }

        let timerText = chau.getData('upgradeTimerText');
        if (timerText) {
            if (timerText.active) timerText.destroy();
            chau.setData('upgradeTimerText', null);
        }
    }

    getMetalShards() {
        if (!this.scene.khoNguyenLieu) return 0;
        let manh = this.scene.khoNguyenLieu.find(m => m.frame === 1);
        return manh ? manh.count : 0;
    }

    deductMetalShards(amount) {
        if (!this.scene.khoNguyenLieu) return;
        let manh = this.scene.khoNguyenLieu.find(m => m.frame === 1);
        if (manh) manh.count -= amount;
    }

    showToast(message) {
        let toast = this.scene.add.text(this.screenWidth / 2, this.screenHeight / 2 + 210, message, {
            fontSize: '19px',
            fill: '#ffffff',
            backgroundColor: '#333333',
            padding: { x: 14, y: 10 }
        }).setOrigin(0.5).setDepth(10005).setScrollFactor(0);

        this.scene.tweens.add({
            targets: toast,
            y: '-=45',
            alpha: 0,
            duration: 1800,
            ease: 'Power2',
            onComplete: () => toast.destroy()
        });
    }

    destroyUI() {
        this.huyNhanGiuChau();
        if (Array.isArray(this.danhSachChau)) {
            this.danhSachChau.forEach(c => {
                this.dungHieuUngKhoiMay(c);
                this.dungHieuUngNangCapChau(c);
            });
        }
        if (Array.isArray(this.danhSachPetSlot)) {
            this.danhSachPetSlot.forEach(slot => {
                this.dungHieuUngOThuCung(slot);
            });
        }
        if (this.holdCircleBg) this.holdCircleBg.destroy();
        if (this.holdCircleArc) this.holdCircleArc.destroy();
        if (this.emptyPotChoiceContainer) this.emptyPotChoiceContainer.destroy();
        if (this.actionMenuContainer) this.actionMenuContainer.destroy();
        if (this.petActionMenuContainer) this.petActionMenuContainer.destroy();
        if (this.upgradeContainer) this.upgradeContainer.destroy();
        if (this.upgradeContentGroup) this.upgradeContentGroup.destroy(true, true);
        if (this.placePotContainer) this.placePotContainer.destroy();
        if (this.placePotContentGroup) this.placePotContentGroup.destroy(true, true);
        if (this.placePetContainer) this.placePetContainer.destroy();
        if (this.placePetContentGroup) this.placePetContentGroup.destroy(true, true);
    }

    update(scrollY) {
        let startY = 0;
        let endY = -800;

        let progress = (scrollY - startY) / (endY - startY);
        progress = Phaser.Math.Clamp(progress, 0, 1);

        let currentScale = 0.4 + (1.0 - 0.4) * progress;
        this.setScale(currentScale);

        if (this.buiTreTrai && this.buiTrePhai) {
            this.buiTreTrai.setScale(0.8 / currentScale);
            this.buiTrePhai.setScale(1 / currentScale);

            this.buiTreTrai.x = -30 / currentScale;
            this.buiTreTrai.y = 15 / currentScale;

            this.buiTrePhai.x = 30 / currentScale;
            this.buiTrePhai.y = 15 / currentScale;
        }
    }
}