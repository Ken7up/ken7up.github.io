import { PET_CATALOG } from './pet-house.js';

export const SEED_DATA = [
    { id: 0, name: 'Hạt Nguyên Tố', frame: 0, price: 100, textureKey: 'caynguyento' },
    { id: 1, name: 'Hạt Kim Loại',  frame: 1, price: 100, textureKey: 'caykimloai' },
    { id: 2, name: 'Hạt Tình Yêu',  frame: 2, price: 100, textureKey: 'caytinhyeu' },
    { id: 3, name: 'Hạt Mật',       frame: 3, price: 100, textureKey: 'caymat' }
];

const PLANT_SETTINGS = {
    'caynguyento': { truongThanh: { scale: 0.4, offsetX: 0, offsetY: -62 }, thuHoach: { scale: 0.6, offsetX: 0, offsetY: -57 } },
    'caykimloai':  { truongThanh: { scale: 0.35, offsetX: 0, offsetY: -64 }, thuHoach: { scale: 0.5, offsetX: 0, offsetY: -60 } },
    'caymat':      { truongThanh: { scale: 0.4, offsetX: -5, offsetY: -63 }, thuHoach: { scale: 0.5, offsetX: 0, offsetY: -60 } },
    'caytinhyeu':  { truongThanh: { scale: 0.4, offsetX: 0, offsetY: -62 }, thuHoach: { scale: 0.5, offsetX: 0, offsetY: -59 } }
};

const REWARD_DATA = {
    'caynguyento': { manhFrame: 0, seedId: 0, seedName: 'Hạt Nguyên Tố' }, // Frame 0: Góc trên trái
    'caykimloai':  { manhFrame: 1, seedId: 1, seedName: 'Hạt Kim Loại' },  // Frame 1: Góc trên phải
    'caytinhyeu':  { manhFrame: 2, seedId: 2, seedName: 'Hạt Tình Yêu' },  // Frame 2: Góc dưới trái
    'caymat':      { manhFrame: 3, seedId: 3, seedName: 'Hạt Mật' }        // Frame 3: Góc dưới phải
};

const TIME_SETTINGS = { hatSangMam: 10000, mamSangTruongThanh: 30000, truongThanhSangThuHoach: 30000, thoiGianNhayMat: 10000 };
const UI_COLORS = { BG_WHITE: 0xffffff, BG_CREAM: 0xf5f0e6, BTN_GREEN: 0x4CAF50, BTN_RED: 0xF44336, BTN_PURPLE: 0x7E57C2 };

export default class FarmingSystem {
    constructor(scene, width, height) {
        this.scene = scene;
        this.width = width;
        this.height = height;
        this.tuiHatGiong = SEED_DATA.map(seed => ({ ...seed, count: 2 }));
        this.chauDangChon = null;
        this.isAutoPlantMode = false;

        this.createInventoryUI();
    }

    createInventoryUI() {
        this.inventoryUI = this.scene.add.container(this.width / 2, this.height / 2).setDepth(9999).setScrollFactor(0).setVisible(false);
        let invOverlay = this.scene.add.rectangle(0, 0, this.width, this.height, 0x000000, 0.5).setInteractive().setScrollFactor(0);
        invOverlay.on('pointerdown', (p, x, y, e) => e.stopPropagation());
        
        let invBg = this.scene.add.graphics().fillStyle(UI_COLORS.BG_WHITE, 1).fillRoundedRect(-250, -300, 500, 600, 20);
        this.invTitle = this.scene.add.text(0, -250, '🎒 CHỌN HẠT GIỐNG', { fontSize: '26px', fill: '#8B4513', fontStyle: 'bold' }).setOrigin(0.5);

        let closeInvBg = this.scene.add.graphics().fillStyle(UI_COLORS.BTN_RED, 1).fillRoundedRect(-100, 230, 200, 50, 15);
        let closeInvText = this.scene.add.text(0, 255, 'Hủy', { fontSize: '22px', fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
        let closeInvHit = this.scene.add.rectangle(0, 255, 200, 50, 0x000000, 0).setInteractive({ useHandCursor: true }).setScrollFactor(0);
        
        closeInvHit.on('pointerdown', () => {
            this.inventoryUI.setVisible(false);
            this.scene.isUIOpen = false;
            this.chauDangChon = null;
            this.isAutoPlantMode = false;
        });

        this.inventoryUI.add([invOverlay, invBg, this.invTitle, closeInvBg, closeInvText, closeInvHit]);
        this.inventoryItemsGroup = this.scene.add.group();
    }

    // Lấy danh sách các chậu đang trống và sẵn sàng trồng trên cùng 1 tầng mây
    layDanhSachChauTrongCungTang(tang) {
        if (!this.scene.bambooSystem || !Array.isArray(this.scene.bambooSystem.danhSachChau)) return [];
        return this.scene.bambooSystem.danhSachChau
            .filter(c => c && c.active && c.getData('tang') === tang && this.scene.bambooSystem.coTheTrongCayVaoChau(c))
            .sort((a, b) => (a.getData('viTri') || 0) - (b.getData('viTri') || 0));
    }

    // Lấy danh sách các chậu đã trưởng thành sẵn sàng thu hoạch trên cùng 1 tầng mây
    layDanhSachChauSanSangThuHoachCungTang(tang) {
        if (!this.scene.bambooSystem || !Array.isArray(this.scene.bambooSystem.danhSachChau)) return [];
        return this.scene.bambooSystem.danhSachChau
            .filter(c => c && c.active && c.getData('tang') === tang && c.getData('sanSangThuHoach'))
            .sort((a, b) => (a.getData('viTri') || 0) - (b.getData('viTri') || 0));
    }

    // Mở túi hạt giống: isAutoMode = false (tự trồng 1 chậu), isAutoMode = true (auto trồng hàng loạt trên tầng)
    moTuiHatGiong(chauDuocChon, isAutoMode = false) {
        if (!chauDuocChon) return;

        let tang = chauDuocChon.getData('tang');
        let pet = this.scene.danhSachPet && this.scene.danhSachPet.find(p => p && p.active && p.getData('tang') === tang);

        // Chế độ Auto trồng cây chỉ hoạt động khi tầng mây đang có pet
        let dungCheDoAuto = Boolean(isAutoMode && pet);

        this.scene.isUIOpen = true;
        this.chauDangChon = chauDuocChon;
        this.isAutoPlantMode = dungCheDoAuto;
        this.inventoryItemsGroup.clear(true, true);

        let danhSachChauTrong = dungCheDoAuto ? this.layDanhSachChauTrongCungTang(tang) : [chauDuocChon];
        if (this.invTitle) {
            this.invTitle.setText(
                dungCheDoAuto
                    ? `⚡ AUTO TRỒNG (${danhSachChauTrong.length} CHẬU TRỐNG)`
                    : '🎒 CHỌN HẠT GIỐNG'
            );
        }

        let startY = -150;
        let indexHienThi = 0; 

        this.tuiHatGiong.forEach((hat, index) => {
            if (hat.count > 0) {
                let rowY = startY + (indexHienThi * 90);
                let rowBg = this.scene.add.graphics().fillStyle(UI_COLORS.BG_CREAM, 1).fillRoundedRect(-200, rowY - 40, 400, 80, 15);
                let icon = this.scene.add.sprite(-150, rowY, 'hatmay', hat.frame).setScale(60 / this.scene.textures.get('hatmay').get().width);
                let nameText = this.scene.add.text(-100, rowY - 15, hat.name, { fontSize: '20px', fill: '#5D4037', fontStyle: 'bold' });
                let countText = this.scene.add.text(-100, rowY + 10, 'Đang sở hữu: ' + hat.count, { fontSize: '16px', fill: '#4CAF50', fontStyle: 'bold' });

                let btnColor = dungCheDoAuto ? UI_COLORS.BTN_PURPLE : UI_COLORS.BTN_GREEN;
                let btnLabel = dungCheDoAuto ? 'Auto trồng' : 'Trồng';

                let plantBtnBg = this.scene.add.graphics().fillStyle(btnColor, 1).fillRoundedRect(70, rowY - 20, 115, 40, 10);
                let plantBtnText = this.scene.add.text(127.5, rowY, btnLabel, { fontSize: '17px', fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
                let plantBtnHit = this.scene.add.rectangle(127.5, rowY, 115, 40, 0x000000, 0).setInteractive({ useHandCursor: true }).setScrollFactor(0);

                plantBtnHit.on('pointerdown', () => {
                    let targetChau = this.chauDangChon;
                    let isAuto = this.isAutoPlantMode;

                    this.inventoryUI.setVisible(false);
                    this.scene.isUIOpen = false;
                    this.chauDangChon = null;
                    this.isAutoPlantMode = false;

                    if (!targetChau) return;

                    if (isAuto) {
                        this.thucHienAutoTrongHangLoat(targetChau, index);
                    } else {
                        if (this.tuiHatGiong[index].count <= 0) return;
                        this.tuiHatGiong[index].count--;
                        this.trongCayNguyento(targetChau, hat);
                    }
                });

                let elements = [rowBg, icon, nameText, countText, plantBtnBg, plantBtnText, plantBtnHit];
                elements.forEach(el => { this.inventoryItemsGroup.add(el); this.inventoryUI.add(el); });
                indexHienThi++;
            }
        });

        if (indexHienThi === 0) {
            let emptyText = this.scene.add.text(0, -50, 'Bạn không có hạt giống nào!\nHãy vào Shop Mây để mua.', { fontSize: '20px', fill: '#D32F2F', align: 'center' }).setOrigin(0.5);
            this.inventoryItemsGroup.add(emptyText);
            this.inventoryUI.add(emptyText);
        }
        this.inventoryUI.setVisible(true);
    }

    // Trồng hàng loạt các chậu đang trống trên cùng 1 tầng mây
    thucHienAutoTrongHangLoat(chauGoc, hatIndex) {
        let hat = this.tuiHatGiong[hatIndex];
        if (!hat || hat.count <= 0) return;

        let tang = chauGoc.getData('tang');
        let pet = this.scene.danhSachPet && this.scene.danhSachPet.find(p => p && p.active && p.getData('tang') === tang);
        if (!pet) {
            // Không còn pet trên tầng -> chỉ trồng 1 chậu đang chọn
            this.tuiHatGiong[hatIndex].count--;
            this.trongCayNguyento(chauGoc, hat);
            return;
        }

        let danhSachChauTrong = this.layDanhSachChauTrongCungTang(tang);
        if (danhSachChauTrong.length === 0) return;

        // Luôn sắp xếp theo thứ tự từ chậu số 1 đến chậu số 5 (viTri: 0 -> 4)
        danhSachChauTrong.sort((a, b) => (a.getData('viTri') || 0) - (b.getData('viTri') || 0));

        let soLuongCoTheTrong = Math.min(danhSachChauTrong.length, hat.count);
        let cacChauSeTrong = danhSachChauTrong.slice(0, soLuongCoTheTrong);

        // Nếu pet đang bận thì vẫn trồng hàng loạt ngay để không bị gián đoạn trải nghiệm
        if (pet.getData('isBusy')) {
            cacChauSeTrong.forEach(c => {
                if (this.tuiHatGiong[hatIndex].count > 0 && this.scene.bambooSystem.coTheTrongCayVaoChau(c)) {
                    this.tuiHatGiong[hatIndex].count--;
                    this.trongCayNguyento(c, hat);
                }
            });
            return;
        }

        // Pet chạy lần lượt qua từng chậu trống trên tầng mây để gieo hạt hàng loạt
        this.petDiTrongHangLoat(pet, cacChauSeTrong, hatIndex);
    }

    petDiTrongHangLoat(pet, danhSachChau, hatIndex) {
        let hat = this.tuiHatGiong[hatIndex];
        if (!pet || !pet.active || !hat || danhSachChau.length === 0) return;

        pet.setData('isBusy', true);

        let petId = pet.getData('petId');
        let petCfg = PET_CATALOG.find(item => item.id === petId) || {};
        let idleAnim = petCfg.idleAnim || 'nguoida_idle';
        let actionAnim = petCfg.harvestAnim || idleAnim;
        let homeX = pet.getData('homeX');
        let homeDepth = pet.getData('homeDepth') || pet.depth;
        let defaultFlipX = petCfg.flipX !== undefined ? Boolean(petCfg.flipX) : true;

        if (this.scene.bambooSystem) {
            this.scene.bambooSystem.bringToTop(pet);
        }
        pet.setDepth(1000);

        const trongChauTiepTheo = (idx) => {
            if (!pet || !pet.active) return;

            if (idx >= danhSachChau.length || this.tuiHatGiong[hatIndex].count <= 0) {
                if (this.scene.anims.exists(idleAnim)) pet.play(idleAnim);
                pet.setFlipX(homeX > pet.x);

                this.scene.tweens.add({
                    targets: pet,
                    x: homeX,
                    duration: Math.max(120, Math.abs(homeX - pet.x) * 4),
                    onComplete: () => {
                        if (!pet || !pet.active) return;
                        pet.setFlipX(defaultFlipX);
                        pet.setDepth(homeDepth);
                        pet.setData('isBusy', false);
                    }
                });
                return;
            }

            let chau = danhSachChau[idx];
            if (!chau || !chau.active || !this.scene.bambooSystem.coTheTrongCayVaoChau(chau)) {
                trongChauTiepTheo(idx + 1);
                return;
            }

            let targetX = chau.x - 30;
            pet.setFlipX(targetX > pet.x);

            this.scene.tweens.add({
                targets: pet,
                x: targetX,
                duration: Math.max(100, Math.abs(targetX - pet.x) * 4),
                onComplete: () => {
                    if (!pet || !pet.active) return;
                    if (this.scene.anims.exists(actionAnim)) {
                        pet.play(actionAnim);
                    }

                    this.scene.time.delayedCall(350, () => {
                        if (
                            this.tuiHatGiong[hatIndex].count > 0 &&
                            chau && chau.active &&
                            this.scene.bambooSystem.coTheTrongCayVaoChau(chau)
                        ) {
                            this.tuiHatGiong[hatIndex].count--;
                            this.trongCayNguyento(chau, hat);
                        }
                        trongChauTiepTheo(idx + 1);
                    });
                }
            });
        };

        trongChauTiepTheo(0);
    }

    trongCayNguyento(chau, thongTinHat) {
        chau.setData('daTrongCay', true);
        let cay = this.scene.add.sprite(chau.x, chau.y - 65, 'hatmay', thongTinHat.frame).setOrigin(0.5, 1);
        cay.setDepth(chau.depth + 0.1);
        cay.setScale(70 / cay.width);
        
        let textureKeyCuaHat = SEED_DATA.find(s => s.id === thongTinHat.id).textureKey;
        cay.setData('loaiHat', thongTinHat.id); 
        cay.setData('loaiCayTexture', textureKeyCuaHat); 
        chau.setData('caySprite', cay);

        if (this.scene.bambooSystem) this.scene.bambooSystem.add(cay);
        this.scene.tweens.add({ targets: cay, y: "-=5", duration: 800, yoyo: true, repeat: -1 });

        this.scene.time.delayedCall(TIME_SETTINGS.hatSangMam, () => {
            if (cay && cay.active) { 
                this.scene.tweens.killTweensOf(cay); 
                cay.setScale(0.45);
                this.giaiDoanMam(cay, chau); 
            }
        });
    }

    giaiDoanMam(cay, chau) {
        cay.setTexture('caymam').setFrame(0).setOrigin(0.5, 0.9);
        cay.y = chau.y - 65; 

        let blinkTimer = this.scene.time.addEvent({
            delay: TIME_SETTINGS.thoiGianNhayMat, 
            callback: () => {
                if (!cay || !cay.active) return;
                cay.setFrame(1);
                this.scene.time.delayedCall(1000, () => { if (cay && cay.active && cay.texture.key === 'caymam') cay.setFrame(0); });
            }, loop: true
        });

        this.scene.time.delayedCall(TIME_SETTINGS.mamSangTruongThanh, () => {
            blinkTimer.remove(); 
            if (cay && cay.active) {
                this.giaiDoanTruongThanh(cay, chau);
            }
        });
    }

    giaiDoanTruongThanh(cay, chau) {
        let textureKey = cay.getData('loaiCayTexture') || 'caynguyento';
        let settings = PLANT_SETTINGS[textureKey].truongThanh; 
        
        cay.setTexture(textureKey).setFrame(0).setOrigin(0.5, 1);
        cay.x = chau.x + settings.offsetX; 
        cay.y = chau.y + settings.offsetY; 
        cay.setScale(settings.scale);

        let blinkTimer = this.scene.time.addEvent({
            delay: TIME_SETTINGS.thoiGianNhayMat,
            callback: () => {
                if (!cay || !cay.active) return;
                cay.setFrame(1); 
                this.scene.time.delayedCall(1000, () => { if (cay && cay.active && cay.texture && cay.texture.key === textureKey && cay.frame.name <= 1) cay.setFrame(0); });
            }, loop: true
        });

        this.scene.time.delayedCall(TIME_SETTINGS.truongThanhSangThuHoach, () => {
            blinkTimer.remove();
            if (cay && cay.active) {
                this.giaiDoanThuHoach(cay, chau);
            }
        });
    }

    giaiDoanThuHoach(cay, chau) {
        let textureKey = cay.getData('loaiCayTexture') || 'caynguyento';
        let settings = PLANT_SETTINGS[textureKey].thuHoach; 
        
        cay.setTexture(textureKey).setFrame(2).setOrigin(0.5, 1);
        cay.x = chau.x + settings.offsetX;
        cay.y = chau.y + settings.offsetY;
        cay.setScale(settings.scale);

        let blinkTimer = this.scene.time.addEvent({
            delay: 10000,
            callback: () => {
                if (!cay || !cay.active) return;
                cay.setFrame(3); 
                this.scene.time.delayedCall(1000, () => { if (cay && cay.active && cay.texture && cay.texture.key === textureKey && cay.frame.name >= 2) cay.setFrame(2); });
            }, loop: true
        });

        // --- LƯU TRẠNG THÁI VÀO CHẬU DÀNH CHO PET AUTO ---
        chau.setData('sanSangThuHoach', true);
        chau.setData('cayDangThuHoach', cay);
        chau.setData('rewardInfo', REWARD_DATA[textureKey]);
        chau.setData('blinkTimer', blinkTimer);

        cay.setInteractive({ useHandCursor: true });
        
        cay.on('pointerdown', (pointer) => {
            if (this.scene.isUIOpen || (pointer && pointer.rightButtonDown())) return;
            if (chau.getData('autoBtn')) return; 

            // 1. Tìm xem tầng mây chứa chậu này có Pet hay không
            let tang = chau.getData('tang');
            let pet = this.scene.danhSachPet && this.scene.danhSachPet.find(p => p && p.active && p.getData('tang') === tang);

            if (pet) {
                // TRƯỜNG HỢP 1: CÓ PET -> Hiện nút AUTO (bấm vào sẽ thu hoạch hàng loạt trên cùng 1 tầng mây)
                this.hienThiNutAuto(chau, pet);
            } else {
                // TRƯỜNG HỢP 2: KHÔNG CÓ PET -> Không hiện nút AUTO, thu hoạch bằng tay ngay lập tức
                blinkTimer.remove();
                cay.disableInteractive(); 
                
                let rewardInfo = REWARD_DATA[textureKey];
                this.tienHanhThuHoach(cay, chau, rewardInfo);
            }
        });
    }
            
    taoHieuUngThuHoach(cay, rewardInfo) {
        let matrix = cay.getWorldTransformMatrix();
        let worldX = matrix.tx;
        let worldY = matrix.ty;

        let startY = worldY - (cay.displayHeight / 2); 

        let expText = this.scene.add.text(worldX, startY - 20, '+100 EXP', { 
            fontSize: '14px', fill: '#FFD700', fontStyle: 'bold', stroke: '#000', strokeThickness: 2 
        }).setOrigin(0.5).setDepth(9999);

        let seedText = this.scene.add.text(worldX, startY, '+2 ' + rewardInfo.seedName, { 
            fontSize: '13px', fill: '#4CAF50', fontStyle: 'bold', stroke: '#000', strokeThickness: 2 
        }).setOrigin(0.5).setDepth(9999);

        let itemSprite = this.scene.add.sprite(worldX, startY + 20, 'manh', rewardInfo.manhFrame)
            .setScale(0.5) 
            .setDepth(9999); 

        this.scene.tweens.add({
            targets: [expText, seedText, itemSprite],
            y: '-=40',            
            alpha: 0,             
            duration: 1500,       
            ease: 'Sine.easeOut', 
            onComplete: () => {
                expText.destroy();
                seedText.destroy();
                itemSprite.destroy();
            }
        });
    }

    tienHanhThuHoach(cay, chau, rewardInfo) {
        if (!cay || !cay.active) return;

        this.scene.soEXP = (this.scene.soEXP || 0) + 100;
        
        let seedInBag = this.tuiHatGiong.find(s => s.id === rewardInfo.seedId);
        if (seedInBag) seedInBag.count += 2;

        if (!this.scene.khoNguyenLieu) this.scene.khoNguyenLieu = [];
        let existingMaterial = this.scene.khoNguyenLieu.find(m => m.frame === rewardInfo.manhFrame);
        if (existingMaterial) {
            existingMaterial.count += 1;
        } else {
            this.scene.khoNguyenLieu.push({ frame: rewardInfo.manhFrame, count: 1 });
        }

        this.taoHieuUngThuHoach(cay, rewardInfo);
        
        cay.destroy(); 
        chau.setData('caySprite', null);
        chau.setData('cayDangThuHoach', null);
        chau.setData('daTrongCay', false);
        chau.setData('sanSangThuHoach', false);
    }

    // Hiển thị nút AUTO phía trên chậu (chỉ hiện khi tầng mây đang có pet)
    hienThiNutAuto(chau, pet) {
        if (!chau || !pet || !pet.active) return;
        if (chau.getData('autoBtn') || pet.getData('isBusy')) return;

        let tang = chau.getData('tang');
        let danhSachThuHoach = this.layDanhSachChauSanSangThuHoachCungTang(tang);
        let labelText = danhSachThuHoach.length > 1 ? `AUTO (${danhSachThuHoach.length})` : 'AUTO';

        let autoBtn = this.scene.add.text(chau.x, chau.y - 130, labelText, {
            fontSize: '18px', fill: '#FFFFFF', backgroundColor: '#E91E63', padding: { x: 10, y: 5 }, fontStyle: 'bold'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true }).setDepth(chau.depth + 2);

        this.scene.bambooSystem.add(autoBtn);
        chau.setData('autoBtn', autoBtn);

        let timeout = this.scene.time.delayedCall(3000, () => {
            if (autoBtn && autoBtn.active) {
                autoBtn.destroy();
                chau.setData('autoBtn', null);
            }
        });

        autoBtn.on('pointerdown', () => {
            timeout.remove();
            autoBtn.destroy();
            chau.setData('autoBtn', null);
            this.petDiThuHoachHangLoat(pet, chau);
        });
    }

    // Pet thu hoạch hàng loạt tất cả cây đã trưởng thành trên cùng 1 tầng mây
    petDiThuHoachHangLoat(pet, chauBatDau) {
        if (!pet || !pet.active || !chauBatDau) return;

        let tang = chauBatDau.getData('tang');
        let danhSachChauThuHoach = this.layDanhSachChauSanSangThuHoachCungTang(tang);

        if (danhSachChauThuHoach.length === 0) return;

        // Luôn thu hoạch tuần tự từ chậu số 1 đến chậu số 5 (viTri: 0 -> 4)
        danhSachChauThuHoach.sort((a, b) => (a.getData('viTri') || 0) - (b.getData('viTri') || 0));

        // Dọn nút AUTO thừa (nếu có) và khóa click thủ công trên các cây chuẩn bị thu hoạch
        danhSachChauThuHoach.forEach(c => {
            let btn = c.getData('autoBtn');
            if (btn && btn.active) {
                btn.destroy();
            }
            c.setData('autoBtn', null);

            let cay = c.getData('cayDangThuHoach');
            if (cay && cay.active) {
                cay.disableInteractive();
            }
        });

        pet.setData('isBusy', true);

        let petId = pet.getData('petId');
        let petCfg = PET_CATALOG.find(item => item.id === petId) || {};
        let idleAnim = petCfg.idleAnim || 'nguoida_idle';
        let harvestAnim = petCfg.harvestAnim || idleAnim;
        let homeX = pet.getData('homeX');
        let homeDepth = pet.getData('homeDepth') || pet.depth;
        let defaultFlipX = petCfg.flipX !== undefined ? Boolean(petCfg.flipX) : true;

        if (this.scene.bambooSystem) {
            this.scene.bambooSystem.bringToTop(pet);
        }
        pet.setDepth(1000);

        const thuHoachChauTiepTheo = (idx) => {
            if (!pet || !pet.active) return;

            if (idx >= danhSachChauThuHoach.length) {
                if (this.scene.anims.exists(idleAnim)) pet.play(idleAnim);
                pet.setFlipX(homeX > pet.x);

                this.scene.tweens.add({
                    targets: pet,
                    x: homeX,
                    duration: Math.max(120, Math.abs(homeX - pet.x) * 5),
                    onComplete: () => {
                        if (!pet || !pet.active) return;
                        pet.setFlipX(defaultFlipX);
                        pet.setDepth(homeDepth);
                        pet.setData('isBusy', false);
                    }
                });
                return;
            }

            let chau = danhSachChauThuHoach[idx];
            if (!chau || !chau.active || !chau.getData('sanSangThuHoach')) {
                thuHoachChauTiepTheo(idx + 1);
                return;
            }

            let cay = chau.getData('cayDangThuHoach');
            let rewardInfo = chau.getData('rewardInfo');
            let blinkTimer = chau.getData('blinkTimer');

            let targetX = chau.x - 30;
            pet.setFlipX(targetX > pet.x);

            this.scene.tweens.add({
                targets: pet,
                x: targetX,
                duration: Math.max(100, Math.abs(targetX - pet.x) * 5),
                onComplete: () => {
                    if (!pet || !pet.active) return;
                    if (this.scene.anims.exists(harvestAnim)) {
                        pet.play(harvestAnim);
                    }

                    this.scene.time.delayedCall(900, () => {
                        if (blinkTimer) blinkTimer.remove();
                        if (cay && cay.active && rewardInfo) {
                            this.tienHanhThuHoach(cay, chau, rewardInfo);
                        }
                        thuHoachChauTiepTheo(idx + 1);
                    });
                }
            });
        };

        thuHoachChauTiepTheo(0);
    }
}