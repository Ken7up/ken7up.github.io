export default class ChoiVit extends Phaser.GameObjects.Container {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.scene = scene;

        // 1. Tạo hình ảnh chòi vịt
        this.sprite = scene.add.image(0, 0, 'choivit');
        this.add(this.sprite);

        // 2. Dữ liệu chăn nuôi (Sẵn sàng cho các bản cập nhật sau)
        this.soLuongVit = 0;
        this.soTrung = 0;
        this.sucChuaToiDa = 10;

        // 3. Thiết lập tương tác (Bấm vào chòi vịt)
        // Lưu ý: Dùng kích thước của sprite để tạo vùng bấm
        this.sprite.setInteractive({ useHandCursor: true });

        this.sprite.on('pointerdown', () => {
            // Chặn bấm xuyên qua nếu đang mở bảng UI khác
            if (this.scene.isUIOpen) return;
            
            this.moGiaoDienChanNuoi();
        });

        // Hiệu ứng nhún nhẹ khi di chuột/chạm vào
        this.sprite.on('pointerover', () => {
            if (!this.scene.isUIOpen) {
                scene.tweens.add({
                    targets: this,
                    scaleX: this.scaleX * 1.05,
                    scaleY: this.scaleY * 1.05,
                    duration: 100
                });
            }
        });

        this.sprite.on('pointerout', () => {
            scene.tweens.add({
                targets: this,
                scaleX: this.baseScale || this.scaleX,
                scaleY: this.baseScale || this.scaleY,
                duration: 100
            });
        });

        // Thêm Container này vào Scene
        scene.add.existing(this);
    }

    // Ghi đè hàm setScale để lưu lại tỉ lệ gốc phục vụ hiệu ứng hover
    setScale(x, y) {
        super.setScale(x, y);
        this.baseScale = x;
        return this;
    }

    // --- KHU VỰC PHÁT TRIỂN CHỨC NĂNG CHĂN NUÔI SAU NÀY ---
    moGiaoDienChanNuoi() {
        console.log("Đã mở chòi vịt! Số vịt hiện tại:", this.soLuongVit);
        // Sau này bạn sẽ viết code mở bảng UI mua vịt, cho ăn, thu hoạch trứng tại đây
    }

    update() {
        // Sau này dùng để cập nhật thời gian vịt lớn hoặc đẻ trứng
    }
}
