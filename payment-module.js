/**
 * โมดูลจัดการการชำระเงิน (Production-ready)
 * เตรียมโครงสร้างรองรับการชำระเงินจริง (PromptPay, Credit Card, etc.)
 */

class PaymentModule {
    constructor(firebaseService) {
        this.firebaseService = firebaseService;
        this.currentPayment = null;
        this.paymentTrackers = new Map();
        this.paymentProviders = {
            'promptpay': {
                name: 'PromptPay',
                icon: 'fa-mobile-alt',
                enabled: true
            },
            'credit_card': {
                name: 'บัตรเครดิต',
                icon: 'fa-credit-card',
                enabled: false // ต้องเปิดใช้งานใน production
            },
            'cash': {
                name: 'เงินสด',
                icon: 'fa-money-bill-wave',
                enabled: true
            }
        };
    }

    /**
     * สร้างคำสั่งซื้อและข้อมูลการชำระเงิน
     * @param {Array} cartItems - สินค้าในตะกร้า
     * @param {number} totalAmount - จำนวนเงินรวม
     * @param {string} shopName - ชื่อร้าน
     * @param {string} paymentMethod - วิธีการชำระเงิน
     * @returns {Promise<Object>} ข้อมูลการชำระเงิน
     */
    async createOrder(cartItems, totalAmount, shopName, paymentMethod = 'promptpay') {
        try {
            // ตรวจสอบวิธีการชำระเงิน
            if (!this.isPaymentMethodEnabled(paymentMethod)) {
                throw new Error(`วิธีการชำระเงิน "${paymentMethod}" ไม่พร้อมใช้งาน`);
            }
            
            // ตรวจสอบจำนวนเงิน
            if (totalAmount <= 0) {
                throw new Error('จำนวนเงินต้องมากกว่า 0 บาท');
            }
            
            // เตรียมข้อมูลคำสั่งซื้อ
            const orderData = {
                items: cartItems.map(item => ({
                    id: item.id,
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity,
                    shop: item.shop || shopName,
                    total: item.price * item.quantity
                })),
                total: totalAmount,
                shop: shopName,
                customerId: this.firebaseService.getCurrentUser()?.uid || 'anonymous',
                customerEmail: this.firebaseService.getCurrentUser()?.email || 'guest@example.com',
                customerName: 'ลูกค้าทั่วไป',
                tableNumber: '1',
                status: 'pending_payment',
                paymentMethod: paymentMethod,
                notes: '',
                metadata: {
                    device: navigator.userAgent,
                    platform: navigator.platform,
                    timestamp: new Date().toISOString()
                }
            };
            
            // สร้างคำสั่งซื้อผ่าน Firebase Service
            const result = await this.firebaseService.createOrder(orderData, shopName);
            
            if (result.success) {
                this.currentPayment = {
                    paymentId: result.paymentId,
                    orderId: result.orderId,
                    orderNumber: result.orderNumber,
                    total: totalAmount,
                    shop: shopName,
                    method: paymentMethod,
                    createdAt: new Date()
                };
                
                // สร้าง QR Code สำหรับ PromptPay
                if (paymentMethod === 'promptpay') {
                    const qrCodeData = await this.generatePromptPayQRCode(
                        result.paymentId, 
                        totalAmount,
                        shopName
                    );
                    
                    return {
                        success: true,
                        ...result,
                        qrCodeData: qrCodeData
                    };
                }
                
                return {
                    success: true,
                    ...result
                };
            }
            
            throw new Error('ไม่สามารถสร้างคำสั่งซื้อได้');
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการสร้างคำสั่งซื้อ:', error);
            throw error;
        }
    }

    /**
     * สร้าง QR Code สำหรับ PromptPay
     * @param {string} paymentId - ID การชำระเงิน
     * @param {number} amount - จำนวนเงิน
     * @param {string} shopName - ชื่อร้าน
     * @returns {Promise<Object>} ข้อมูล QR Code
     */
    async generatePromptPayQRCode(paymentId, amount, shopName) {
        try {
            // ข้อมูลสำหรับสร้าง QR Code PromptPay
            // รูปแบบ: https://www.blognone.com/node/95133
            const promptpayData = {
                type: '000201', // Payload Format Indicator
                version: '010212', // Point of Initiation Method
                merchantInfo: {
                    guid: '0016A000000677010111', // PromptPay Merchant ID
                    id: '1234567890123', // Merchant ID (ควรเป็นค่าจริง)
                    name: shopName.substring(0, 25) // ชื่อร้าน (ไม่เกิน 25 ตัวอักษร)
                },
                currency: '764', // 764 = THB
                amount: amount.toFixed(2),
                country: 'TH',
                merchantCity: 'Lampang',
                postalCode: '52000',
                additionalData: {
                    billNumber: paymentId,
                    storeLabel: 'ร้านอาหารออนไลน์',
                    terminalLabel: 'วิทยาลัยอาชีวศึกษาลำปาง'
                }
            };
            
            // แปลงเป็น string สำหรับสร้าง QR Code
            const qrString = this.formatPromptPayString(promptpayData);
            
            // สร้าง QR Code URL (ใช้ Google Charts API)
            const qrCodeUrl = `https://chart.googleapis.com/chart?chs=300x300&cht=qr&chl=${encodeURIComponent(qrString)}&choe=UTF-8`;
            
            // ใน production ควรใช้ API จริงของธนาคารหรือ payment gateway
            console.log('🔗 สร้าง QR Code สำหรับ PromptPay สำเร็จ');
            
            return {
                qrCodeUrl: qrCodeUrl,
                paymentId: paymentId,
                amount: amount,
                shopName: shopName,
                expirationTime: new Date(Date.now() + 30 * 60 * 1000) // 30 นาที
            };
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการสร้าง QR Code:', error);
            
            // Fallback: ใช้ QR Code ง่ายๆ
            const fallbackUrl = `https://chart.googleapis.com/chart?chs=300x300&cht=qr&chl=${encodeURIComponent(`PAYMENT:${paymentId}&AMOUNT:${amount}&SHOP:${shopName}`)}`;
            
            return {
                qrCodeUrl: fallbackUrl,
                paymentId: paymentId,
                amount: amount,
                shopName: shopName,
                expirationTime: new Date(Date.now() + 30 * 60 * 1000),
                isFallback: true
            };
        }
    }

    /**
     * จัดรูปแบบ string สำหรับ PromptPay QR Code
     */
    formatPromptPayString(data) {
        // นี่เป็นตัวอย่างโครงสร้างเท่านั้น
        // ใน production ต้องใช้รูปแบบตามมาตรฐานจริง
        return `00020101021229370016A000000677010111021312345678901235802TH530376454${data.amount}6304`;
    }

    /**
     * เริ่มติดตามสถานะการชำระเงิน
     * @param {string} paymentId - ID การชำระเงิน
     * @param {Function} onStatusChange - ฟังก์ชันเรียกกลับเมื่อสถานะเปลี่ยน
     * @param {Object} options - ตัวเลือกเพิ่มเติม
     * @returns {Function} ฟังก์ชันยกเลิกการติดตาม
     */
    startPaymentTracking(paymentId, onStatusChange, options = {}) {
        const defaultOptions = {
            timeout: 30 * 60 * 1000, // 30 นาที
            retryCount: 3,
            retryDelay: 5000 // 5 วินาที
        };
        
        const trackingOptions = { ...defaultOptions, ...options };
        
        console.log(`🔍 เริ่มติดตามสถานะการชำระเงิน: ${paymentId}`);
        
        // เริ่มฟังสถานะจาก Firebase
        const unsubscribe = this.firebaseService.listenToPaymentStatus(
            paymentId, 
            async (payment) => {
                if (!payment) {
                    console.warn(`⚠️ ไม่พบข้อมูลการชำระเงิน: ${paymentId}`);
                    return;
                }
                
                console.log(`📊 อัพเดทสถานะการชำระเงิน: ${paymentId} -> ${payment.status}`);
                
                // แจ้งเตือน listener
                onStatusChange(payment.status, payment);
                
                // จัดการตามสถานะ
                switch (payment.status) {
                    case 'paid':
                        await this.handlePaymentSuccess(paymentId, payment);
                        this.stopPaymentTracking(paymentId);
                        break;
                        
                    case 'failed':
                        await this.handlePaymentFailure(paymentId, payment);
                        this.stopPaymentTracking(paymentId);
                        break;
                        
                    case 'expired':
                        await this.handlePaymentExpiry(paymentId, payment);
                        this.stopPaymentTracking(paymentId);
                        break;
                }
            }
        );

        // ตั้งค่า timeout
        const timeoutId = setTimeout(async () => {
            console.log(`⏰ หมดเวลาติดตามการชำระเงิน: ${paymentId}`);
            
            // ตรวจสอบสถานะล่าสุด
            const payment = await this.firebaseService.getPayment(paymentId);
            if (payment && payment.status === 'pending') {
                await this.handlePaymentTimeout(paymentId, payment);
                onStatusChange('timeout', payment);
            }
            
            this.stopPaymentTracking(paymentId);
        }, trackingOptions.timeout);

        // บันทึกข้อมูล tracker
        this.paymentTrackers.set(paymentId, {
            unsubscribe,
            onStatusChange,
            timeoutId,
            options: trackingOptions,
            startedAt: new Date(),
            retryCount: 0
        });

        // คืนฟังก์ชันหยุดติดตาม
        return () => this.stopPaymentTracking(paymentId);
    }

    /**
     * หยุดติดตามสถานะการชำระเงิน
     * @param {string} paymentId - ID การชำระเงิน
     */
    stopPaymentTracking(paymentId) {
        const tracker = this.paymentTrackers.get(paymentId);
        
        if (tracker) {
            console.log(`🛑 หยุดติดตามสถานะการชำระเงิน: ${paymentId}`);
            
            // ยกเลิกการฟังจาก Firebase
            if (tracker.unsubscribe && typeof tracker.unsubscribe === 'function') {
                tracker.unsubscribe();
            }
            
            // เคลียร์ timeout
            if (tracker.timeoutId) {
                clearTimeout(tracker.timeoutId);
            }
            
            // ลบออกจาก Map
            this.paymentTrackers.delete(paymentId);
        }
    }

    /**
     * จัดการเมื่อชำระเงินสำเร็จ
     */
    async handlePaymentSuccess(paymentId, paymentData) {
        console.log(`✅ การชำระเงินสำเร็จ: ${paymentId}`);
        
        try {
            // อัพเดทข้อมูลการชำระเงิน
            await this.firebaseService.updatePaymentStatus(paymentId, 'paid', {
                paidAt: new Date().toISOString(),
                confirmedBy: 'system'
            });
            
            // ส่ง notification ไปยังครัว (ถ้ามี WebSocket หรือ Firebase Cloud Messaging)
            await this.notifyKitchen(paymentData.orderId);
            
            // บันทึกประวัติการชำระเงินสำเร็จ
            await this.logPaymentSuccess(paymentId, paymentData);
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการจัดการการชำระเงินสำเร็จ:', error);
        }
    }

    /**
     * จัดการเมื่อชำระเงินล้มเหลว
     */
    async handlePaymentFailure(paymentId, paymentData) {
        console.error(`❌ การชำระเงินล้มเหลว: ${paymentId}`);
        
        try {
            // บันทึกเหตุผลความล้มเหลว
            await this.firebaseService.updatePaymentStatus(paymentId, 'failed', {
                failedReason: paymentData.failedReason || 'unknown',
                failedAt: new Date().toISOString()
            });
            
            // บันทึกประวัติการชำระเงินล้มเหลว
            await this.logPaymentFailure(paymentId, paymentData);
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการจัดการการชำระเงินล้มเหลว:', error);
        }
    }

    /**
     * จัดการเมื่อการชำระเงินหมดอายุ
     */
    async handlePaymentExpiry(paymentId, paymentData) {
        console.log(`⌛ การชำระเงินหมดอายุ: ${paymentId}`);
        
        try {
            await this.firebaseService.updatePaymentStatus(paymentId, 'expired', {
                expiredAt: new Date().toISOString()
            });
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการจัดการการชำระเงินหมดอายุ:', error);
        }
    }

    /**
     * จัดการเมื่อการติดตามหมดเวลา
     */
    async handlePaymentTimeout(paymentId, paymentData) {
        console.log(`⏰ การชำระเงินเกินเวลาที่กำหนด: ${paymentId}`);
        
        try {
            await this.firebaseService.updatePaymentStatus(paymentId, 'timeout', {
                timeoutAt: new Date().toISOString()
            });
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการจัดการการชำระเงินเกินเวลา:', error);
        }
    }

    /**
     * แจ้งเตือนครัวว่ามีคำสั่งซื้อใหม่
     */
    async notifyKitchen(orderId) {
        try {
            // ใน production ควรใช้ Firebase Cloud Messaging หรือ WebSocket
            console.log(`🔔 แจ้งเตือนครัว: มีคำสั่งซื้อใหม่ ${orderId}`);
            
            // บันทึก notification ลง Firestore
            const notification = {
                type: 'new_order',
                orderId: orderId,
                timestamp: new Date().toISOString(),
                read: false,
                priority: 'high'
            };
            
            console.log('📝 Notification data:', notification);
            // ในโค้ดจริง: await db.collection('notifications').add(notification);
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการแจ้งเตือนครัว:', error);
        }
    }

    /**
     * ลองชำระเงินใหม่
     * @param {string} paymentId - ID การชำระเงิน
     * @param {string} newMethod - วิธีการชำระเงินใหม่
     * @returns {Promise<Object>} ผลลัพธ์
     */
    async retryPayment(paymentId, newMethod = 'promptpay') {
        try {
            console.log(`🔄 ลองชำระเงินใหม่: ${paymentId} ด้วยวิธี ${newMethod}`);
            
            // ดึงข้อมูลการชำระเงินเดิม
            const payment = await this.firebaseService.getPayment(paymentId);
            if (!payment) {
                throw new Error('ไม่พบข้อมูลการชำระเงิน');
            }
            
            // รีเซ็ตสถานะเป็น pending
            const success = await this.firebaseService.updatePaymentStatus(paymentId, 'pending', {
                retryCount: (payment.retryCount || 0) + 1,
                retryMethod: newMethod,
                retryAt: new Date().toISOString()
            });
            
            if (success) {
                // สร้าง QR Code ใหม่ถ้าเป็น PromptPay
                if (newMethod === 'promptpay') {
                    const qrCodeData = await this.generatePromptPayQRCode(
                        paymentId,
                        payment.amount,
                        payment.shop
                    );
                    
                    return {
                        success: true,
                        paymentId: paymentId,
                        qrCodeData: qrCodeData,
                        message: 'เริ่มต้นการชำระเงินใหม่สำเร็จ'
                    };
                }
                
                return {
                    success: true,
                    paymentId: paymentId,
                    message: 'เริ่มต้นการชำระเงินใหม่สำเร็จ'
                };
            }
            
            throw new Error('ไม่สามารถเริ่มต้นการชำระเงินใหม่ได้');
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการลองชำระเงินใหม่:', error);
            throw error;
        }
    }

    /**
     * ตรวจสอบสถานะการชำระเงิน
     */
    async checkPaymentStatus(paymentId) {
        try {
            const payment = await this.firebaseService.getPayment(paymentId);
            if (!payment) {
                return {
                    success: false,
                    message: 'ไม่พบข้อมูลการชำระเงิน'
                };
            }
            
            const statusMap = {
                'pending': { text: 'รอการชำระเงิน', color: 'warning' },
                'paid': { text: 'ชำระเงินสำเร็จ', color: 'success' },
                'failed': { text: 'ชำระเงินล้มเหลว', color: 'error' },
                'expired': { text: 'หมดอายุ', color: 'warning' },
                'timeout': { text: 'เกินเวลาที่กำหนด', color: 'error' }
            };
            
            const statusInfo = statusMap[payment.status] || { text: payment.status, color: 'info' };
            
            return {
                success: true,
                status: payment.status,
                statusText: statusInfo.text,
                statusColor: statusInfo.color,
                payment: payment,
                isExpired: this.isPaymentExpired(payment)
            };
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการตรวจสอบสถานะ:', error);
            throw error;
        }
    }

    /**
     * ตรวจสอบว่าการชำระเงินหมดอายุหรือไม่
     */
    isPaymentExpired(payment) {
        if (!payment.expiresAt) return false;
        
        const expiresAt = new Date(payment.expiresAt);
        const now = new Date();
        
        return now > expiresAt;
    }

    /**
     * ตรวจสอบวิธีการชำระเงินพร้อมใช้งานหรือไม่
     */
    isPaymentMethodEnabled(method) {
        const provider = this.paymentProviders[method];
        return provider && provider.enabled === true;
    }

    /**
     * ดึงรายการวิธีการชำระเงินที่พร้อมใช้งาน
     */
    getAvailablePaymentMethods() {
        return Object.entries(this.paymentProviders)
            .filter(([key, provider]) => provider.enabled)
            .map(([key, provider]) => ({
                id: key,
                name: provider.name,
                icon: provider.icon
            }));
    }

    /**
     * บันทึกประวัติการชำระเงินสำเร็จ
     */
    async logPaymentSuccess(paymentId, paymentData) {
        try {
            const logData = {
                paymentId: paymentId,
                orderId: paymentData.orderId,
                amount: paymentData.amount,
                method: paymentData.paymentMethod || 'promptpay',
                status: 'success',
                timestamp: new Date().toISOString(),
                metadata: {
                    userAgent: navigator.userAgent,
                    ip: 'unknown' // ใน production ควรได้จาก backend
                }
            };
            
            console.log('📝 บันทึกประวัติการชำระเงินสำเร็จ:', logData);
            // ในโค้ดจริง: await db.collection('paymentLogs').add(logData);
            
        } catch (error) {
            console.warn('⚠️ ไม่สามารถบันทึกประวัติการชำระเงินได้:', error);
        }
    }

    /**
     * บันทึกประวัติการชำระเงินล้มเหลว
     */
    async logPaymentFailure(paymentId, paymentData) {
        try {
            const logData = {
                paymentId: paymentId,
                orderId: paymentData.orderId,
                amount: paymentData.amount,
                method: paymentData.paymentMethod || 'promptpay',
                status: 'failed',
                reason: paymentData.failedReason || 'unknown',
                timestamp: new Date().toISOString(),
                metadata: {
                    userAgent: navigator.userAgent
                }
            };
            
            console.log('📝 บันทึกประวัติการชำระเงินล้มเหลว:', logData);
            // ในโค้ดจริง: await db.collection('paymentLogs').add(logData);
            
        } catch (error) {
            console.warn('⚠️ ไม่สามารถบันทึกประวัติการชำระเงินล้มเหลวได้:', error);
        }
    }

    /**
     * ดึงข้อมูลการชำระเงินปัจจุบัน
     */
    getCurrentPayment() {
        return this.currentPayment;
    }

    /**
     * ล้างข้อมูลการชำระเงินปัจจุบัน
     */
    clearCurrentPayment() {
        this.currentPayment = null;
    }
}

export default PaymentModule;