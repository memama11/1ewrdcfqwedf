/**
 * โมดูลจัดการคำสั่งซื้อ
 */

class OrdersModule {
    constructor(firebaseService) {
        this.firebaseService = firebaseService;
        this.orders = [];
        this.currentShop = null;
        this.filterStatus = 'pending';
        console.log('📦 OrdersModule initialized');
    }

    /**
     * ตั้งค่าร้านปัจจุบัน
     */
    setCurrentShop(shopName) {
        this.currentShop = shopName;
        if (this.firebaseService) {
            this.firebaseService.setCurrentShop(shopName);
        }
        console.log(`🏪 ตั้งค่าร้านสำหรับ OrdersModule: ${shopName}`);
    }

    /**
     * ตั้งค่าการกรองสถานะ
     */
    setFilter(status) {
        this.filterStatus = status;
        console.log(`🎯 ตั้งค่าการกรองคำสั่งซื้อ: ${status}`);
    }

    /**
     * โหลดคำสั่งซื้อ
     */
    async loadOrders() {
        try {
            console.log('📡 กำลังโหลดคำสั่งซื้อจาก Firebase...');
            
            if (!this.firebaseService || !this.currentShop) {
                throw new Error('Firebase service หรือร้านค้าไม่ได้ตั้งค่า');
            }
            
            const status = this.filterStatus === 'all' ? 'all' : this.filterStatus;
            const orders = await this.firebaseService.getOrdersByShop(this.currentShop, status);
            this.orders = orders || [];
            
            console.log(`✅ โหลดคำสั่งซื้อสำเร็จ: ${this.orders.length} รายการ`);
            return this.orders;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดคำสั่งซื้อ:', error);
            this.orders = [];
            return [];
        }
    }

    /**
     * ดึงคำสั่งซื้อจาก ID
     */
    getOrderById(orderId) {
        return this.orders.find(o => o.id === orderId) || null;
    }

    /**
     * อัปเดตสถานะคำสั่งซื้อ
     */
    async updateOrderStatus(orderId, status) {
        try {
            console.log(`📝 กำลังอัปเดตสถานะคำสั่งซื้อ: ${orderId} → ${status}`);
            
            if (!this.firebaseService) {
                throw new Error('Firebase service ไม่ได้ตั้งค่า');
            }
            
            const success = await this.firebaseService.updateOrderStatus(orderId, status);
            
            if (success) {
                // อัพเดท cache
                const index = this.orders.findIndex(o => o.id === orderId);
                if (index !== -1) {
                    this.orders[index].status = status;
                }
                console.log(`✅ อัปเดตสถานะคำสั่งซื้อสำเร็จ: ${orderId}`);
            }
            
            return success;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการอัปเดตสถานะคำสั่งซื้อ:', error);
            throw error;
        }
    }

    /**
     * ฟังการเปลี่ยนแปลงคำสั่งซื้อแบบ real-time
     */
    listenToOrderChanges(callback, shop) {
        try {
            if (!this.firebaseService) {
                console.warn('⚠️ Firebase service ไม่ได้ตั้งค่า ไม่สามารถฟังการเปลี่ยนแปลงได้');
                return () => {};
            }
            
            const status = this.filterStatus === 'all' ? 'all' : this.filterStatus;
            console.log(`👂 กำลังฟังการเปลี่ยนแปลงคำสั่งซื้อสำหรับร้าน: ${shop}, สถานะ: ${status}`);
            
            return this.firebaseService.listenToOrderChanges((orders) => {
                this.orders = orders || [];
                callback(orders);
            }, shop, status);
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการตั้งค่าฟังการเปลี่ยนแปลง:', error);
            return () => {};
        }
    }

    /**
     * ดึงรายการคำสั่งซื้อที่กำลังดำเนินการ
     */
    getActiveOrders() {
        return this.orders.filter(order => 
            order.status === 'pending' || order.status === 'preparing'
        );
    }

    /**
     * ดึงรายการคำสั่งซื้อที่เสร็จสิ้น
     */
    getCompletedOrders() {
        return this.orders.filter(order => order.status === 'completed');
    }

    /**
     * ดึงจำนวนคำสั่งซื้อตามสถานะ
     */
    getOrderCountByStatus(status) {
        return this.orders.filter(order => order.status === status).length;
    }
}

export default OrdersModule;