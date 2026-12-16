export default class Environment {
    constructor(scene, width, height, groundLevelY) {
        this.scene = scene;
        this.width = width;
        this.height = height;
        this.groundLevelY = groundLevelY;
        this.groundOffsetY = 0;
        this.daoDat_Y = 400; // Giữ lại mốc tọa độ Y để căn vị trí đá và hàng rào bên dưới

        this.createSky();
        this.createGroundAndRoad(); 
        this.createMountainsAndRocks();
        this.createHangRaoDaoDat(); // Đổi tên hàm từ createDaoDat thành createHangRaoDaoDat
        this.createGachLotDuong();
        this.createMayBay();
        this.createFencesAndGate();
    }

    createSky() {
        // Fix bầu trời: Cố định giữa màn hình, hiển thị full màn hình
        let sky = this.scene.add.image(this.width / 2, this.height / 2, 'Sky').setOrigin(0.5, 0.5).setDepth(0); 
        sky.setDisplaySize(this.width, this.height);
        sky.setScrollFactor(0); // Giữ nguyên trên camera khi vuốt lên xuống
    }

    createGroundAndRoad() {
        // Fix mặt đất: Đổi depth = 0.4 (Nằm sau đảo đất, nhưng che được chân núi phía xa)
        this.ground = this.scene.add.image(0, this.height + this.groundOffsetY, 'ground').setOrigin(0, 1).setDepth(0.4);
        this.ground.displayWidth = this.width; 
        this.ground.scaleY = this.ground.scaleX;

        let duongHeight = this.scene.textures.get('duong').get().height;
        let scaleConDuong = 1.6; 
        let conDuongOffsetY = this.height; 
        this.scene.add.tileSprite(0, conDuongOffsetY, this.width / scaleConDuong, duongHeight, 'duong')
            .setOrigin(0, 1).setDepth(0.45).setScale(scaleConDuong).setScrollFactor(0, 1);
    }

    createMountainsAndRocks() {
        let groundDisplayHeight = this.ground.height * this.ground.scaleY;
        this.mountainY = (this.height + this.groundOffsetY) - groundDisplayHeight + 50; 
        
        let nui = this.scene.add.image(0, this.mountainY, 'nui').setOrigin(0, 1).setDepth(0.2).setScale(this.width / this.scene.textures.get('nui').get().width).setScrollFactor(0, 1);
        let nui1 = this.scene.add.image(0, this.mountainY, 'nui1').setOrigin(0, 1).setDepth(0.3).setScale(this.width / this.scene.textures.get('nui1').get().width).setScrollFactor(0, 1);

        let heSoScale = this.width / 400;

        // ĐIỀU CHỈNH LẠI KHOẢNG CÁCH RẢI ĐÁ
        // Điểm bắt đầu rải (phía trên màn hình): Ngay sát trước hàng rào đảo đất
        let yDaBatDau = this.daoDat_Y + 300; 
        
        // Điểm kết thúc rải (phía dưới màn hình): Vừa đúng vị trí hàng rào của cổng rào
        let yDaKetThuc = (this.height + this.groundOffsetY) - 60; 

        const raiDaCoDinh = (fixX, fixedScale) => {
            let index = 0;
            // Vòng lặp chạy từ hàng rào chân núi xuống cổng rào 
            // để viên đá phía trước (Y lớn) đè lên viên phía sau (Y nhỏ)
            for (let y = yDaBatDau; y <= yDaKetThuc; y += 25) {
                let rock = this.scene.add.sprite(fixX, y, 'rock', index % 3);
                
                // Depth 1.3 để nằm trên mặt đất và đảo đất
                rock.setDepth(1.3 + (y / 10000)); 
                
                rock.setScale(fixedScale * heSoScale).setRotation(0).setScrollFactor(0, 1);
                if (index % 2 === 0) rock.setFlipX(true);
                index++;
            }
        };

        raiDaCoDinh(15, 0.04);              
        raiDaCoDinh(this.width + 10, 0.04); 
        raiDaCoDinh(5, 0.02);              
        raiDaCoDinh(this.width - 10, 0.04); 
    }

    createHangRaoDaoDat() {
        let daoDat_X = this.width / 2;
        
        // Phần ảnh 'daodat' và hiệu ứng bay đã được chuyển sang file pet-house.js
        // Ở đây chỉ giữ lại 3 hàng rào phía dưới khu vực đảo đất

        let hangRaoY = this.daoDat_Y + 320; 
        let hrScale = 0.15 * (this.width / 400); 
        let khoangCachCay = 0; 
        let startX = 0; 

        for (let i = 0; i < 3; i++) {
            // Giảm depth của hàng rào xuống 0.43 để nó nằm dưới lớp đá (đang là 0.46)
            let hangRao = this.scene.add.image(0, hangRaoY, 'hangrao').setOrigin(0.5, 1).setDepth(0.43).setScale(hrScale).setScrollFactor(0, 1);
            if (i === 0) {
                khoangCachCay = hangRao.width * hrScale;
                startX = daoDat_X - (khoangCachCay * 2) / 2;
            }
            hangRao.x = startX + i * khoangCachCay;
        }
    }

    createGachLotDuong() {
        let gocX = 320;
        let gocY = this.groundLevelY - 45;
        let toaDoX_HienTai = gocX - 205;
        let toaDoY_HienTai = gocY + 15;

        // --- Thêm 3 viên gạch bên trái (dưới cái đe thợ rèn) ---
        let gachTraiX = toaDoX_HienTai - 25; // Dịch sang trái 1 ô (25 pixel) so với ô gốc
        let gachTraiY = toaDoY_HienTai + 15; // Lấy tọa độ Y của hàng ngang
        for (let j = 0; j < 3; j++) {
            this.scene.add.image(gachTraiX - (j * 25), gachTraiY, 'gach')
                .setOrigin(0.5, 0.5)
                .setDepth(1.02)
                .setScale(0.8, 0.5);
        }

        // Vòng lặp 25 viên gạch gốc
        for (let i = 1; i <= 25; i++) {
            this.scene.add.image(toaDoX_HienTai, toaDoY_HienTai, 'gach')
                .setOrigin(0.5, 0.5)
                .setDepth(1.02)
                .setScale(0.8, 0.5);
            if (i === 1) toaDoY_HienTai += 15;
            else toaDoX_HienTai += 25;
        }
    }

    createMayBay() {
        // Mây bay lơ lửng nằm giữa vùng trời (0) và núi (0.2)
        this.maybay = this.scene.add.image(this.width + 150, this.mountainY - 300, 'maybay').setOrigin(0.5, 0.6).setDepth(0.15).setScale(1).setScrollFactor(0, 0.75);
    }

    createFencesAndGate() {
        let congRaoScale = 0.45; // TN
        let hrScaleTruoc = 0.35; // TN
        let baseOriginY = this.height + this.groundOffsetY; 
        let viTriYCong = baseOriginY - 5; // CT
        let viTriYHangRao = baseOriginY - 35; // CT

        // Depth rất cao vì nó nằm ở tiền cảnh (gần màn hình nhất)
        this.congRao = this.scene.add.sprite(this.width / 2, viTriYCong, 'congrao', 0).setOrigin(0.5, 1).setDepth(2000).setScrollFactor(0, 1).setScale(congRaoScale);
        let congRaoWidth = this.congRao.width * congRaoScale;

        this.scene.add.image((this.width / 2) - (congRaoWidth / 2) + 25, viTriYHangRao, 'hangrao').setOrigin(1, 1).setDepth(1999).setScrollFactor(0, 1).setScale(hrScaleTruoc);
        this.scene.add.image((this.width / 2) + (congRaoWidth / 2) - 25, viTriYHangRao, 'hangrao').setOrigin(0, 1).setDepth(1999).setScrollFactor(0, 1).setScale(hrScaleTruoc);

        this.congRao.setInteractive({ useHandCursor: true });
        let isGateClosed = true;
        
        this.congRao.on('pointerdown', () => {
            if (this.scene.isUIOpen) return; 
            isGateClosed = !isGateClosed; 
            if (isGateClosed) {
                this.congRao.setFrame(0); 
                this.congRao.y = viTriYCong; 
            } else {
                this.congRao.setFrame(1); 
                this.congRao.y = viTriYCong + 3; 
            }
        });
    }

    update() {
        if (this.maybay && this.maybay.active) {
            this.maybay.x -= 0.3;
            let halfWidth = (this.maybay.width * this.maybay.scaleX) / 2;
            if (this.maybay.x < -halfWidth) {
                this.maybay.x = this.width + halfWidth;
            }
        }
    }
}