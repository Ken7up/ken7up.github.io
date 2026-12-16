const UI_COLORS = {
    BG_WHITE: 0xffffff,
    BG_CREAM: 0xf5f0e6,
    BTN_RED: 0xF44336,
    BTN_PURPLE: 0x9C27B0
};

export default class DarkCloudEvent {
    constructor(scene, width, height, groundLevelY) {
        this.scene = scene;
        this.width = width;
        this.height = height;

        if (typeof this.scene.vuongMien === 'undefined') {
            this.scene.vuongMien = 0;
        }

        this.createCloud(groundLevelY);
        this.createEventUI();
    }

    drawWindStreak(graphics, length, bend, color, alpha, lineWidth) {
        graphics.clear();
        const curve = new Phaser.Curves.QuadraticBezier(
            new Phaser.Math.Vector2(0, 0),
            new Phaser.Math.Vector2(length * 0.5, bend),
            new Phaser.Math.Vector2(length, bend * 0.35)
        );
        graphics.lineStyle(lineWidth, color, alpha);
        curve.draw(graphics, 14);
    }

    addWindGlideEffect(targetCloud, options = {}) {
        const {
            baseScale = 0.4,
            windDir = 1,
            streakColor = 0xd1c4e9,
            mistColor = 0xede7f6,
            maxAlpha = 0.5,
            speed = 620,
            spawnDelay = 185
        } = options;

        this.scene.tweens.add({
            targets: targetCloud,
            x: targetCloud.x - windDir * 8,
            angle: -windDir * 2.2,
            scale: baseScale * 1.03,
            duration: 1300,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        this.scene.time.addEvent({
            delay: spawnDelay,
            loop: true,
            callback: () => {
                if (!targetCloud || !targetCloud.active || !this.scene || !this.scene.sys) return;

                const startX = targetCloud.x - windDir * Phaser.Math.Between(35, 65);
                const startY = targetCloud.y + Phaser.Math.Between(-28, 28);
                const len = Phaser.Math.Between(55, 95);
                const bend = Phaser.Math.Between(-7, 7);
                const lineWidth = Phaser.Math.FloatBetween(1.6, 2.8);

                const streak = this.scene.add
                    .graphics()
                    .setDepth(targetCloud.depth - 1)
                    .setPosition(startX, startY)
                    .setAlpha(0);

                if (windDir < 0) {
                    streak.setScale(-1, 1);
                }

                this.drawWindStreak(streak, len, bend, streakColor, maxAlpha, lineWidth);

                this.scene.tweens.add({
                    targets: streak,
                    x: startX + windDir * Phaser.Math.Between(110, 165),
                    y: startY + Phaser.Math.Between(-5, 5),
                    alpha: { from: 0, to: 1 },
                    duration: speed * 0.25,
                    ease: 'Sine.easeOut'
                });

                this.scene.tweens.add({
                    targets: streak,
                    x: startX + windDir * Phaser.Math.Between(155, 210),
                    alpha: 0,
                    delay: speed * 0.3,
                    duration: speed * 0.7,
                    ease: 'Quad.easeIn',
                    onComplete: () => streak.destroy()
                });
            }
        });

        this.scene.time.addEvent({
            delay: Math.round(spawnDelay * 1.55),
            loop: true,
            callback: () => {
                if (!targetCloud || !targetCloud.active || !this.scene || !this.scene.sys) return;

                const mx = targetCloud.x - windDir * Phaser.Math.Between(10, 28);
                const my = targetCloud.y + Phaser.Math.Between(-20, 22);
                const rx = Phaser.Math.Between(12, 20);
                const ry = Phaser.Math.Between(6, 10);

                const puff = this.scene.add
                    .ellipse(mx, my, rx * 2, ry * 2, mistColor, maxAlpha * 0.65)
                    .setDepth(targetCloud.depth - 1);

                this.scene.tweens.add({
                    targets: puff,
                    x: mx + windDir * Phaser.Math.Between(85, 130),
                    y: my + Phaser.Math.Between(-6, 6),
                    scaleX: 2.2,
                    scaleY: 0.45,
                    alpha: 0,
                    duration: speed * 0.95,
                    ease: 'Cubic.easeOut',
                    onComplete: () => puff.destroy()
                });
            }
        });
    }

    createCloud(groundLevelY) {
        let yTangMay1 = groundLevelY - 900;
        let shopCloudX = 400;
        let shopCloudY = yTangMay1 + 200;

        let darkCloud = this.scene.add.sprite(shopCloudX + 150, shopCloudY - 15, 'mayden', 0)
            .setOrigin(0.5, 0.5)
            .setScale(0.4)
            .setDepth(50);

        this.scene.tweens.add({
            targets: darkCloud,
            y: darkCloud.y + 15,
            duration: 2000,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        this.addWindGlideEffect(darkCloud, {
            baseScale: 0.4,
            windDir: 1,
            streakColor: 0xd1c4e9,
            mistColor: 0xede7f6,
            maxAlpha: 0.5,
            speed: 620,
            spawnDelay: 185
        });

        if (!this.scene.anims.exists('may_den_blink')) {
            this.scene.anims.create({
                key: 'may_den_blink',
                frames: this.scene.anims.generateFrameNumbers('mayden', { start: 0, end: 1 }),
                frameRate: 8,
                yoyo: true,
                repeatDelay: 10000,
                repeat: -1
            });
        }
        darkCloud.play('may_den_blink');

        darkCloud.setInteractive({ useHandCursor: true });
        darkCloud.on('pointerdown', () => {
            if (this.scene.isUIOpen) return;
            this.scene.isUIOpen = true;
            this.eventDauText.setText('🥜 ' + this.scene.soDau);
            this.eventVuongMienText.setText('👑 ' + this.scene.vuongMien);
            this.eventUI.setVisible(true);
        });
    }

    createEventUI() {
        this.eventUI = this.scene.add.container(this.width / 2, this.height / 2)
            .setDepth(10000)
            .setScrollFactor(0)
            .setVisible(false);

        let overlay = this.scene.add.rectangle(0, 0, this.width, this.height, 0x000000, 0.6)
            .setInteractive()
            .setScrollFactor(0);
        overlay.on('pointerdown', (p, x, y, e) => e.stopPropagation());

        let bgGraphics = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_CREAM, 1)
            .fillRoundedRect(-250, -300, 500, 600, 30);

        let titleText = this.scene.add.text(0, -250, '🌩️ SỰ KIỆN MÂY ĐEN', {
            fontSize: '30px',
            fill: '#4A148C',
            fontStyle: '900'
        }).setOrigin(0.5);

        let currencyBg = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_WHITE, 1)
            .fillRoundedRect(-200, -200, 400, 50, 15);

        this.eventDauText = this.scene.add.text(-100, -175, '🥜 0', {
            fontSize: '22px',
            fill: '#8B4513',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        this.eventVuongMienText = this.scene.add.text(100, -175, '👑 0', {
            fontSize: '22px',
            fill: '#FF8F00',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let cardBg = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BG_WHITE, 1)
            .lineStyle(3, 0x9C27B0, 1)
            .fillRoundedRect(-120, -120, 240, 280, 20)
            .strokeRoundedRect(-120, -120, 240, 280, 20);

        let teruImg = this.scene.add.sprite(0, -20, 'terubozu', 0).setScale(1.5);

        let itemName = this.scene.add.text(0, 60, 'Teru Teru Bozu', {
            fontSize: '20px',
            fill: '#5D4037',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let itemPrice = this.scene.add.text(0, 95, 'Giá: 1000 🥜 + 100 👑', {
            fontSize: '18px',
            fill: '#D32F2F',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let buyBtnBg = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BTN_PURPLE, 1)
            .fillRoundedRect(-80, 120, 160, 40, 15);

        let buyBtnText = this.scene.add.text(0, 140, 'Đổi Vật Phẩm', {
            fontSize: '18px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let buyBtnHit = this.scene.add.rectangle(0, 140, 160, 40, 0x000000, 0)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);

        buyBtnHit.on('pointerdown', () => {
            if (this.scene.soDau >= 1000 && this.scene.vuongMien >= 100) {
                this.scene.soDau -= 1000;
                this.scene.vuongMien -= 100;

                if (this.scene.khoNguyenLieu && this.scene.khoNguyenLieu[2]) {
                    this.scene.khoNguyenLieu[2].count -= 100;
                }

                this.scene.soTeruBozu = (this.scene.soTeruBozu || 0) + 1;

                this.eventDauText.setText('🥜 ' + this.scene.soDau);
                this.eventVuongMienText.setText('👑 ' + this.scene.vuongMien);

                buyBtnText.setText('Đổi Thành Công!');
                this.scene.time.delayedCall(1500, () => { buyBtnText.setText('Đã Sở Hữu'); });
                buyBtnHit.disableInteractive();
            } else {
                buyBtnText.setText('Không đủ tài nguyên!');
                this.scene.time.delayedCall(1000, () => { buyBtnText.setText('Đổi Vật Phẩm'); });
            }
        });

        let closeBtnBg = this.scene.add.graphics()
            .fillStyle(UI_COLORS.BTN_RED, 1)
            .fillRoundedRect(-200, 200, 400, 50, 20);

        let closeBtnText = this.scene.add.text(0, 225, 'Đóng', {
            fontSize: '24px',
            fill: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        let closeBtnHit = this.scene.add.rectangle(0, 225, 400, 50, 0x000000, 0)
            .setInteractive({ useHandCursor: true })
            .setScrollFactor(0);

        closeBtnHit.on('pointerdown', () => {
            this.scene.isUIOpen = false;
            this.eventUI.setVisible(false);
        });

        this.eventUI.add([
            overlay, bgGraphics, titleText, currencyBg,
            this.eventDauText, this.eventVuongMienText,
            cardBg, teruImg, itemName, itemPrice,
            buyBtnBg, buyBtnText, buyBtnHit,
            closeBtnBg, closeBtnText, closeBtnHit
        ]);
    }
}
