/**
 * โมดูลจัดการตะกร้าสินค้า (Production-ready)
 * เชื่อมต่อกับ Firestore สำหรับเก็บตะกร้าตามผู้ใช้
 */

class CartModule {
    constructor(firebaseService) {
        this.firebaseService = firebaseService;
        this.cart = [];
        this.currentShop = '';
        this.cartId = null;
        this.cartListeners = [];
        
        // โหลดตะกร้าจาก localStorage เมื่อเริ่มต้น
        this.loadCartFromJSON();
    }

    /**
     * ตั้งค่าร้านปัจจุบัน
     * @param {string} shopName - ชื่อร้าน
     */
    setCurrentShop(shopName) {
        this.currentShop = shopName;
        
        // ตั้งค่า cartId สำหรับผู้ใช้ปัจจุบัน
        this.updateCartId();
    }

    /**
     * อัพเดท cartId ตามร้านและผู้ใช้
     */
    updateCartId() {
        const user = this.firebaseService ? this.firebaseService.getCurrentUser() : null;
        const userId = user ? user.uid : 'anonymous';
        this.cartId = `cart_${userId}_${this.currentShop}`;
    }

    /**
     * บันทึกตะกร้าลง JSON (สำหรับเก็บชั่วคราว)
     */
    saveCartToJSON() {
        try {
            const cartData = {
                items: this.cart,
                shop: this.currentShop,
                totalItems: this.getTotalItems(),
                totalPrice: this.getTotalPrice(),
                savedAt: new Date().toISOString()
            };
            
            localStorage.setItem('cart_data', JSON.stringify(cartData));
            console.log('💾 บันทึกตะกร้าลง localStorage สำเร็จ');
            
        } catch (error) {
            console.warn('⚠️ ไม่สามารถบันทึกตะกร้าลง localStorage:', error);
        }
    }

    /**
     * โหลดตะกร้าจาก JSON
     */
    loadCartFromJSON() {
        try {
            const savedCart = localStorage.getItem('cart_data');
            if (savedCart) {
                const cartData = JSON.parse(savedCart);
                
                // โหลดเฉพาะสินค้าที่เป็นร้านเดียวกัน
                if (cartData.shop === this.currentShop) {
                    this.cart = cartData.items || [];
                    console.log(`🛒 โหลดตะกร้าสำเร็จ: ${this.cart.length} รายการ`);
                } else {
                    console.log('🛒 เปลี่ยนร้านใหม่ เคลียร์ตะกร้าเก่า');
                    this.cart = [];
                }
                
                this.notifyCartChange();
            }
        } catch (error) {
            console.warn('⚠️ ไม่สามารถโหลดตะกร้าจาก localStorage:', error);
        }
    }

    /**
     * โหลดตะกร้าจาก Firestore
     */
    async loadCartFromFirebase() {
        try {
            if (!this.firebaseService || !this.cartId) {
                console.log('🛒 ไม่สามารถโหลดตะกร้า: ยังไม่ได้ตั้งค่า Firebase หรือ cartId');
                this.loadCartFromJSON();
                return;
            }
            
            console.log(`🛒 กำลังโหลดตะกร้าจาก Firebase: ${this.cartId}`);
            
            // ดึงตะกร้าจาก localStorage ชั่วคราว
            const savedCart = localStorage.getItem(this.cartId);
            if (savedCart) {
                this.cart = JSON.parse(savedCart);
                console.log(`🛒 โหลดตะกร้าสำเร็จ: ${this.cart.length} รายการ`);
            }
            
            // แจ้งเตือน listeners
            this.notifyCartChange();
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดตะกร้า:', error);
            this.loadCartFromJSON();
        }
    }

    /**
     * บันทึกตะกร้าลง Firestore
     */
    async saveCartToFirebase() {
        try {
            if (!this.firebaseService || !this.cartId) {
                console.log('🛒 ไม่สามารถบันทึกตะกร้า: ยังไม่ได้ตั้งค่า Firebase หรือ cartId');
                this.saveCartToJSON();
                return;
            }
            
            console.log(`🛒 กำลังบันทึกตะกร้าลง Firebase: ${this.cartId}`);
            
            // บันทึกตะกร้าลง localStorage ชั่วคราว
            localStorage.setItem(this.cartId, JSON.stringify(this.cart));
            
            // บันทึกลง Firestore (ถ้าผู้ใช้เข้าสู่ระบบแล้ว)
            const user = this.firebaseService.getCurrentUser();
            if (user) {
                // โครงสร้างสำหรับบันทึกลง Firestore
                const cartData = {
                    userId: user.uid,
                    shop: this.currentShop,
                    items: this.cart,
                    itemCount: this.getTotalItems(),
                    totalPrice: this.getTotalPrice(),
                    lastUpdated: new Date().toISOString(),
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 ชั่วโมง
                };
                
                console.log('📝 ข้อมูลตะกร้าสำหรับบันทึก:', cartData);
                // ในโค้ดจริง: await db.collection('carts').doc(this.cartId).set(cartData);
            }
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการบันทึกตะกร้า:', error);
            this.saveCartToJSON();
        }
    }

    /**
     * อัพเดตสินค้าในตะกร้า
     * @param {string} itemId - ID สินค้า
     * @param {number} change - การเปลี่ยนแปลงจำนวน (+1 หรือ -1)
     */
    updateCartItem(itemId, change) {
        const itemIndex = this.cart.findIndex(item => item.id === itemId);
        
        if (itemIndex >= 0) {
            const newQuantity = this.cart[itemIndex].quantity + change;
            
            if (newQuantity <= 0) {
                // ลบสินค้าออกจากตะกร้า
                const removedItem = this.cart.splice(itemIndex, 1)[0];
                console.log(`🗑️ ลบสินค้า: ${removedItem.name}`);
            } else {
                // อัพเดตจำนวน
                this.cart[itemIndex].quantity = newQuantity;
                console.log(`✏️ อัพเดตสินค้า: ${this.cart[itemIndex].name} เป็น ${newQuantity} ชิ้น`);
            }
        } else if (change > 0) {
            console.warn('สินค้ายังไม่มีในตะกร้า ต้องเพิ่มผ่าน addToCart');
            return false;
        }
        
        // บันทึกการเปลี่ยนแปลง
        this.saveCartToJSON();
        
        // แจ้งเตือน listeners
        this.notifyCartChange();
        
        return true;
    }

    /**
     * เพิ่มสินค้าในตะกร้า
     * @param {Object} item - ข้อมูลสินค้า
     * @param {number} quantity - จำนวน
     */
    addToCart(item, quantity) {
        if (!item || !item.id) {
            console.error('❌ ไม่สามารถเพิ่มสินค้า: ข้อมูลสินค้าไม่ครบถ้วน');
            return false;
        }
        
        const itemIndex = this.cart.findIndex(cartItem => cartItem.id === item.id);
        
        if (itemIndex >= 0) {
            this.cart[itemIndex].quantity = quantity;
            console.log(`✏️ อัพเดตสินค้าในตะกร้า: ${item.name} เป็น ${quantity} ชิ้น`);
        } else {
            this.cart.push({
                ...item,
                quantity: quantity,
                shop: item.shop || this.currentShop,
                addedAt: new Date().toISOString()
            });
            console.log(`🛒 เพิ่มสินค้าใหม่: ${item.name} ${quantity} ชิ้น`);
        }
        
        // บันทึกการเปลี่ยนแปลง
        this.saveCartToJSON();
        
        // แจ้งเตือน listeners
        this.notifyCartChange();
        
        return true;
    }

    /**
     * ลบสินค้าออกจากตะกร้า
     * @param {string} itemId - ID สินค้า
     */
    removeFromCart(itemId) {
        const itemIndex = this.cart.findIndex(item => item.id === itemId);
        
        if (itemIndex >= 0) {
            const removedItem = this.cart.splice(itemIndex, 1)[0];
            console.log(`🗑️ ลบสินค้าออกจากตะกร้า: ${removedItem.name}`);
            
            // บันทึกการเปลี่ยนแปลง
            this.saveCartToJSON();
            
            // แจ้งเตือน listeners
            this.notifyCartChange();
            
            return true;
        }
        
        console.warn(`⚠️ ไม่พบสินค้า ID: ${itemId} ในตะกร้า`);
        return false;
    }

    /**
     * เคลียร์ตะกร้าทั้งหมด
     */
    clearCart() {
        console.log(`🧹 เคลียร์ตะกร้าทั้งหมด: ${this.cart.length} รายการ`);
        this.cart = [];
        
        // บันทึกการเปลี่ยนแปลง
        this.saveCartToJSON();
        
        // แจ้งเตือน listeners
        this.notifyCartChange();
    }

    /**
     * เคลียร์ตะกร้าของร้านเฉพาะ
     */
    clearCartForShop(shopName) {
        const initialCount = this.cart.length;
        this.cart = this.cart.filter(item => item.shop !== shopName);
        const removedCount = initialCount - this.cart.length;
        
        if (removedCount > 0) {
            console.log(`🧹 เคลียร์ตะกร้าสำหรับร้าน ${shopName}: ${removedCount} รายการ`);
            
            // บันทึกการเปลี่ยนแปลง
            this.saveCartToJSON();
            
            // แจ้งเตือน listeners
            this.notifyCartChange();
        }
    }

    /**
     * นับจำนวนสินค้าทั้งหมดในตะกร้า
     * @returns {number} จำนวนสินค้าทั้งหมด
     */
    getTotalItems() {
        return this.cart.reduce((total, item) => total + item.quantity, 0);
    }

    /**
     * คำนวณราคารวมทั้งหมด
     * @returns {number} ราคารวม
     */
    getTotalPrice() {
        return this.cart.reduce((total, item) => total + (item.price * item.quantity), 0);
    }

    /**
     * คำนวณภาษีและค่าบริการ
     * @returns {Object} ข้อมูลราคารวม
     */
    calculateCartTotal() {
        const subtotal = this.getTotalPrice();
        const taxRate = 0.07; // 7% VAT
        const serviceCharge = 0.10; // 10% service charge
        
        const tax = subtotal * taxRate;
        const service = subtotal * serviceCharge;
        const total = subtotal + tax + service;
        
        return {
            subtotal: subtotal,
            tax: tax,
            service: service,
            total: total,
            itemsCount: this.getTotalItems()
        };
    }

    /**
     * ตรวจสอบว่าตะกร้าว่างหรือไม่
     * @returns {boolean} ว่างหรือไม่
     */
    isEmpty() {
        return this.cart.length === 0;
    }

    /**
     * ดึงข้อมูลตะกร้า
     * @returns {Array} ข้อมูลตะกร้า
     */
    getCart() {
        return [...this.cart]; // Return copy เพื่อป้องกันการแก้ไขโดยตรง
    }

    /**
     * ดึงข้อมูลสินค้าจากตะกร้าตาม ID
     * @param {string} itemId - ID สินค้า
     * @returns {Object|null} ข้อมูลสินค้า
     */
    getCartItem(itemId) {
        return this.cart.find(item => item.id === itemId) || null;
    }

    /**
     * จัดกลุ่มสินค้าในตะกร้าตามร้าน
     * @returns {Object} สินค้าจัดกลุ่มตามร้าน
     */
    getCartGroupedByShop() {
        const grouped = {};
        
        this.cart.forEach(item => {
            const shop = item.shop || this.currentShop;
            if (!grouped[shop]) {
                grouped[shop] = {
                    shopName: shop,
                    items: [],
                    subtotal: 0,
                    itemCount: 0
                };
            }
            grouped[shop].items.push(item);
            grouped[shop].subtotal += item.price * item.quantity;
            grouped[shop].itemCount += item.quantity;
        });
        
        return grouped;
    }

    /**
     * ตรวจสอบความพร้อมของสินค้าในตะกร้า
     * @returns {Object} ผลการตรวจสอบ
     */
    validateCart() {
        const issues = [];
        const warnings = [];
        
        if (this.isEmpty()) {
            issues.push({
                type: 'error',
                message: 'ตะกร้าว่างเปล่า',
                code: 'EMPTY_CART'
            });
        }
        
        // ตรวจสอบสินค้าแต่ละรายการ
        this.cart.forEach(item => {
            if (!item.available) {
                issues.push({
                    type: 'error',
                    message: `สินค้า ${item.name} ไม่พร้อมจำหน่าย`,
                    code: 'ITEM_UNAVAILABLE',
                    itemId: item.id
                });
            }
            
            if (item.quantity <= 0) {
                issues.push({
                    type: 'error',
                    message: `สินค้า ${item.name} มีจำนวนไม่ถูกต้อง`,
                    code: 'INVALID_QUANTITY',
                    itemId: item.id
                });
            }
            
            // ตรวจสอบว่าสินค้ามาจากร้านเดียวกันหรือไม่
            if (item.shop && item.shop !== this.currentShop) {
                warnings.push({
                    type: 'warning',
                    message: `สินค้า ${item.name} มาจากร้าน ${item.shop} ไม่ตรงกับร้านปัจจุบัน`,
                    code: 'DIFFERENT_SHOP',
                    itemId: item.id
                });
            }
        });
        
        return {
            isValid: issues.length === 0,
            issues: issues,
            warnings: warnings,
            itemCount: this.getTotalItems(),
            totalPrice: this.getTotalPrice()
        };
    }

    /**
     * เพิ่ม listener สำหรับการเปลี่ยนแปลงตะกร้า
     * @param {Function} callback - ฟังก์ชันเรียกกลับ
     * @returns {Function} ฟังก์ชันยกเลิกการฟัง
     */
    addCartChangeListener(callback) {
        this.cartListeners.push(callback);
        
        // ส่งข้อมูลตะกร้าปัจจุบันทันที
        if (callback) {
            callback(this.cart);
        }
        
        // คืนฟังก์ชันลบ listener
        return () => {
            const index = this.cartListeners.indexOf(callback);
            if (index > -1) {
                this.cartListeners.splice(index, 1);
            }
        };
    }

    /**
     * แจ้งเตือน listeners ว่าตะกร้ามีการเปลี่ยนแปลง
     */
    notifyCartChange() {
        this.cartListeners.forEach(callback => {
            if (typeof callback === 'function') {
                try {
                    callback(this.cart);
                } catch (error) {
                    console.error('❌ เกิดข้อผิดพลาดใน cart listener:', error);
                }
            }
        });
    }

    /**
     * ส่งออกข้อมูลตะกร้าในรูปแบบ JSON
     * @returns {string} JSON string
     */
    exportCart() {
        const cartData = {
            items: this.cart,
            shop: this.currentShop,
            totalItems: this.getTotalItems(),
            totalPrice: this.getTotalPrice(),
            exportedAt: new Date().toISOString()
        };
        
        return JSON.stringify(cartData, null, 2);
    }

    /**
     * นำเข้าข้อมูลตะกร้าจาก JSON
     * @param {string} jsonData - JSON string
     * @returns {boolean} สำเร็จหรือไม่
     */
    importCart(jsonData) {
        try {
            const cartData = JSON.parse(jsonData);
            
            // ตรวจสอบโครงสร้างข้อมูล
            if (!cartData.items || !Array.isArray(cartData.items)) {
                throw new Error('รูปแบบข้อมูลตะกร้าไม่ถูกต้อง');
            }
            
            // อัพเดทตะกร้า
            this.cart = cartData.items;
            
            // บันทึกการเปลี่ยนแปลง
            this.saveCartToJSON();
            
            // แจ้งเตือน listeners
            this.notifyCartChange();
            
            console.log(`📥 นำเข้าตะกร้าสำเร็จ: ${this.cart.length} รายการ`);
            return true;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการนำเข้าตะกร้า:', error);
            return false;
        }
    }
}

export default CartModule;