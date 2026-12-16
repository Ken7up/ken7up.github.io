// Cấu hình danh sách thú cưng trong game để dùng chung giữa Shop và Tầng mây
export const PET_CATALOG = [
    {
        id: 'nguoida',
        name: 'Người Đá',
        texture: 'nguoida',
        frame: 0,
        idleAnim: 'nguoida_idle',
        harvestAnim: 'nguoida_harvest',
        scale: 0.5,
        flipX: true,
        costDau: 1000,
        costManh: 100,
        desc: 'Tự động thu hoạch cây chín trên tầng mây'
    }
];

export default class PetHouse extends Phaser.GameObjects.Image {
    constructor(scene, screenWidth, screenHeight) {
        // Tọa độ trung tâm của đảo đất
        const daoDat_X = screenWidth / 2;
        const daoDat_Y = 400;

        // Tọa độ đặt Nhà Pet (cổng Torii) nằm trên bề mặt đảo đất
        const x = daoDat_X;
        const y = daoDat_Y - 5;
        const scaleNhaPet = 0.15;
        const depthDaoDat = 0.4;
        const depthNhaPet = 0.41;

        // 1. KHỞI TẠO IMAGE NHÀ PET
        super(scene, x, y, 'nhapet');
        scene.add.existing(this);

        this.setOrigin(0.5, 1);
        this.setScale(scaleNhaPet);
        this.setDepth(depthNhaPet);

        // Khởi tạo danh sách thú cưng đã sở hữu trên scene
        if (!Array.isArray(scene.ownedPets)) {
            scene.ownedPets = [];
        }
        if (scene.hasStoneGolem && !scene.ownedPets.includes('nguoida')) {
            scene.ownedPets.push('nguoida');
        }

        // 2. KHỞI TẠO ĐẢO ĐẤT
        this.daodat = scene.add.image(daoDat_X, daoDat_Y, 'daodat')
            .setScale(0.8)
            .setDepth(depthDaoDat);

        // 3. TẠO HIỆU ỨNG LƠ LỬNG ĐỒNG BỘ CHO CẢ ĐẢO ĐẤT VÀ NHÀ PET
        scene.tweens.add({
            targets: [this.daodat, this],
            y: '-=30',
            duration: 2500,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        // 4. TẠO ANIMATION CHO PET (Nếu chưa có)
        if (!scene.anims.exists('nguoida_idle')) {
            scene.anims.create({
                key: 'nguoida_idle',
                frames: scene.anims.generateFrameNumbers('nguoida', { start: 0, end: 5 }),
                frameRate: 6,
                repeat: -1
            });
        }
        if (!scene.anims.exists('nguoida_harvest')) {
            scene.anims.create({
                key: 'nguoida_harvest',
                frames: scene.anims.generateFrameNumbers('nguoida', { start: 6, end: 11 }),
                frameRate: 6,
                repeat: -1
            });
        }

        // 5. KHỞI TẠO GIAO DIỆN MUA BÁN
        this.createShopUI(scene, screenWidth, screenHeight);

        // 6. SỰ KIỆN CLICK VÀO NHÀ PET
        this.setInteractive({ useHandCursor: true });
        this.on('pointerdown', () => {
            if (scene.isUIOpen) return;
            this.openShop();
        });
    }

    createShopUI(scene, width, height) {
        this.shopUI = scene.add.container(width / 2, height / 2).setDepth(9999).setScrollFactor(0).setVisible(false);

        let overlay = scene.add.rectangle(0, 0, width, height, 0x000000, 0.6).setInteractive();
        overlay.on('pointerdown', (p, x, y, e) => e.stopPropagation());

        // Nền giao diện
        let bg = scene.add.graphics().fillStyle(0xf5f0e6, 1).fillRoundedRect(-200, -260, 400, 520, 20);
        let title = scene.add.text(0, -220, 'MUA THÚ CƯNG', { fontSize: '28px', fill: '#8B4513', fontStyle: 'bold' }).setOrigin(0.5);

        // Hiển thị số đậu và mảnh hiện có
        let soManh = (scene.khoNguyenLieu && scene.khoNguyenLieu[0]) ? scene.khoNguyenLieu[0].count : 0;
        this.resourceText = scene.add.text(0, -170, `Đậu: ${scene.soDau || 0} 🥜 | Mảnh: ${soManh} 🔮`, {
            fontSize: '20px',
            fill: '#000000',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // Khung chứa Pet
        let cardBg = scene.add.graphics().fillStyle(0xffffff, 1).lineStyle(3, 0x4CAF50, 1)
            .fillRoundedRect(-120, -120, 240, 300, 20)
            .strokeRoundedRect(-120, -120, 240, 300, 20);

        // Ô nền nhỏ tô màu nhẹ phía sau Pet
        let itemImgBg = scene.add.graphics().fillStyle(0xe8f5e9, 1).fillRoundedRect(-80, -110, 160, 150, 15);

        // Ảnh Pet và ép kích thước
        let petImage = scene.add.sprite(0, -35, 'nguoida', 0).setOrigin(0.5, 0.5);
        let maxKichThuoc = 120;
        let scaleFactor = Math.min(maxKichThuoc / petImage.width, maxKichThuoc / petImage.height);
        petImage.setScale(scaleFactor);

        // Cập nhật giá hiển thị
        let priceText = scene.add.text(0, 90, 'Giá: 1000 🥜 + 100 🔮', {
            fontSize: '18px',
            fill: '#D32F2F',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // Nút Đổi
        this.buyBtnBg = scene.add.graphics().fillStyle(0x4CAF50, 1).fillRoundedRect(-80, 140, 160, 40, 15);
        this.buyBtnText = scene.add.text(0, 160, 'Đổi', { fontSize: '18px', fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
        this.buyBtnHit = scene.add.rectangle(0, 160, 160, 40, 0x000000, 0).setInteractive({ useHandCursor: true });
        this.buyBtnHit.on('pointerdown', () => this.buyStoneGolem());

        // Nút Đóng
        let closeBtnBg = scene.add.graphics().fillStyle(0xF44336, 1).fillRoundedRect(-80, 200, 160, 45, 10);
        let closeBtnText = scene.add.text(0, 222, 'Đóng', { fontSize: '20px', fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
        let closeBtnHit = scene.add.rectangle(0, 222, 160, 45, 0x000000, 0).setInteractive({ useHandCursor: true });

        closeBtnHit.on('pointerdown', () => {
            scene.isUIOpen = false;
            this.shopUI.setVisible(false);
        });

        // Gom tất cả vào container
        this.shopUI.add([
            overlay, bg, title, this.resourceText,
            cardBg, itemImgBg, petImage, priceText,
            this.buyBtnBg, this.buyBtnText, this.buyBtnHit,
            closeBtnBg, closeBtnText, closeBtnHit
        ]);

        // Fix lỗi Scroll Camera
        this.shopUI.each(child => {
            child.setScrollFactor(0);
        });
    }

    openShop() {
        this.scene.isUIOpen = true;

        // Cập nhật lại tài nguyên mỗi khi mở bảng
        if (this.resourceText) {
            let soManh = (this.scene.khoNguyenLieu && this.scene.khoNguyenLieu[0]) ? this.scene.khoNguyenLieu[0].count : 0;
            this.resourceText.setText(`Đậu: ${this.scene.soDau || 0} 🥜 | Mảnh: ${soManh} 🔮`);
        }

        const isOwned = Boolean(
            this.scene.hasStoneGolem ||
            (Array.isArray(this.scene.ownedPets) && this.scene.ownedPets.includes('nguoida'))
        );

        // Kiểm tra trạng thái sở hữu để hiển thị nút
        if (isOwned) {
            this.buyBtnText.setText('Đã sở hữu');
            this.buyBtnBg.clear();
            this.buyBtnBg.fillStyle(0x888888, 1).fillRoundedRect(-80, 140, 160, 40, 15);
            this.buyBtnHit.disableInteractive();
        } else {
            this.buyBtnText.setText('Đổi');
            this.buyBtnBg.clear();
            this.buyBtnBg.fillStyle(0x4CAF50, 1).fillRoundedRect(-80, 140, 160, 40, 15);
            this.buyBtnHit.setInteractive({ useHandCursor: true });
        }

        this.shopUI.setVisible(true);
    }

    buyStoneGolem() {
        if (
            this.scene.hasStoneGolem ||
            (Array.isArray(this.scene.ownedPets) && this.scene.ownedPets.includes('nguoida'))
        ) {
            return;
        }

        let soDau = this.scene.soDau || 0;
        let soManh = (this.scene.khoNguyenLieu && this.scene.khoNguyenLieu[0]) ? this.scene.khoNguyenLieu[0].count : 0;

        if (soDau >= 1000 && soManh >= 100) {
            this.scene.soDau -= 1000;
            this.scene.khoNguyenLieu[0].count -= 100;
            this.scene.hasStoneGolem = true;

            // Lưu vào danh sách thú cưng đang sở hữu (CHƯA đặt lên tầng mây ngay)
            if (!Array.isArray(this.scene.ownedPets)) {
                this.scene.ownedPets = [];
            }
            if (!this.scene.ownedPets.includes('nguoida')) {
                this.scene.ownedPets.push('nguoida');
            }

            if (this.resourceText) {
                let soManhMoi = this.scene.khoNguyenLieu[0].count;
                this.resourceText.setText(`Đậu: ${this.scene.soDau || 0} 🥜 | Mảnh: ${soManhMoi} 🔮`);
            }

            this.buyBtnText.setText('Đã sở hữu');
            this.buyBtnBg.clear();
            this.buyBtnBg.fillStyle(0x888888, 1).fillRoundedRect(-80, 140, 160, 40, 15);
            this.buyBtnHit.disableInteractive();

            // Hiển thị thông báo hướng dẫn người chơi lên tầng mây đặt thú cưng
            this.showShopNotice('Đã sở hữu Người Đá! Hãy chọn ô trống trên tầng mây để đặt.');
        } else {
            this.showShopNotice('Không đủ Đậu hoặc Mảnh!', '#D32F2F');
        }
    }

    showShopNotice(message, color = '#2E7D32') {
        if (!this.warningText) {
            this.warningText = this.scene.add.text(0, 118, message, {
                fontSize: '13px',
                fill: color,
                fontStyle: 'bold',
                align: 'center',
                wordWrap: { width: 350 }
            }).setOrigin(0.5).setScrollFactor(0);
            this.shopUI.add(this.warningText);
        } else {
            this.warningText.setText(message);
            this.warningText.setColor(color);
        }

        this.warningText.setVisible(true);
        if (this.noticeTimer) {
            this.noticeTimer.remove(false);
        }
        this.noticeTimer = this.scene.time.delayedCall(2500, () => {
            if (this.warningText) this.warningText.setVisible(false);
        });
    }
}