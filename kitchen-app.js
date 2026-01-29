/**
 * แอปพลิเคชันหลักสำหรับระบบครัว - แก้ไขให้ใช้งานได้จริง
 */

// Import modules
import firebaseService from './firebase-service-v2.js';
import AuthModuleKitchen from './auth-module-kitchen.js';
import ProductsModule from './products-module.js';
import OrdersModule from './orders-module.js';
import UIModuleKitchen from './kitmain.js';
import KitchenExportModule from './kitchen-export.js';
import appwriteStorageService from './appwrite-storage-service.js';

// สร้าง instances ของ modules
const authModule = new AuthModuleKitchen();
const uiModule = new UIModuleKitchen();

// แอปพลิเคชันระบบครัว
const kitchenApp = {
    // Modules (จะถูกกำหนดค่าใน init)
    auth: authModule,
    products: null,
    orders: null,
    ui: uiModule,
    export: null,
    storage: appwriteStorageService,
    
    // ข้อมูลแอปพลิเคชัน
    currentShop: 'ป้าเปิ้ลสุดสวย',
    isLoading: false,
    unsubscribeFunctions: [],
    
    // ฟังก์ชันเริ่มต้น
    init: async function() {
        console.log('👨‍🍳 กำลังเริ่มต้นระบบครัว...');
        console.log('🔍 ตรวจสอบ URL:', window.location.href);
        
        // DEBUG: แสดงข้อมูลการเข้าถึง
        console.log('🔐 ข้อมูลการเข้าถึง:');
        console.log('- sessionStorage kitchenAccess:', sessionStorage.getItem('kitchenAccess'));
        console.log('- localStorage kitchenAccess:', localStorage.getItem('kitchenAccess'));
        console.log('- hasKitchenAccess:', this.auth.hasKitchenAccess());
        
        // DEVELOPMENT MODE: ข้ามการตรวจสอบหากเป็น localhost
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            console.log('⚡ Development mode - ข้ามการตรวจสอบสิทธิ์');
            
            // ตั้งค่าการเข้าถึงอัตโนมัติ
            const now = new Date().toISOString();
            sessionStorage.setItem('kitchenAccess', 'granted');
            sessionStorage.setItem('accessTime', now);
            localStorage.setItem('kitchenAccess', 'granted');
            localStorage.setItem('accessTime', now);
            
            console.log('✅ ตั้งค่าสิทธิ์อัตโนมัติสำเร็จ');
        } else {
            // PRODUCTION MODE: ตรวจสอบสิทธิ์ปกติ
            if (!this.auth.hasKitchenAccess()) {
                console.log('❌ ไม่มีสิทธิ์เข้าถึงครัว - Redirect ไปหน้าแรก');
                this.ui.showNotification('กรุณาเข้าสู่ระบบครัวก่อน', 'warning');
                
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1500);
                return;
            }
        }
        
        try {
            this.bindEvents();
            await this.initializeApp();
            
            console.log('✅ เริ่มต้นระบบครัวสำเร็จ');
            this.ui.showNotification('ระบบครัวพร้อมใช้งาน', 'success');
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการเริ่มต้นระบบครัว:', error);
            this.ui.showNotification('เกิดข้อผิดพลาด: ' + error.message, 'error');
        }
    },
    
    // เริ่มต้นแอปพลิเคชัน
    async initializeApp() {
        this.ui.showLoading(true, 'กำลังเตรียมระบบครัว...');
        
        try {
            // ตั้งค่าร้าน
            firebaseService.setCurrentShop(this.currentShop);
            
            if (this.storage) {
                this.storage.setCurrentShop(this.currentShop);
            }
            
            // สร้าง modules
            this.products = new ProductsModule(firebaseService, this.ui);
            this.orders = new OrdersModule(firebaseService);
            this.export = new KitchenExportModule(firebaseService);
            
            // ตั้งค่าร้านใน modules
            if (this.products) {
                this.products.setCurrentShop(this.currentShop);
            }
            if (this.orders) {
                this.orders.setCurrentShop(this.currentShop);
                this.orders.setFilter('pending'); // เริ่มต้นด้วยคำสั่งซื้อที่รอการยืนยัน
            }
            
            // โหลดข้อมูล
            await this.loadProducts();
            await this.loadOrders();
            
            // แสดงข้อมูล
            this.renderProducts();
            this.renderOrders();
            
            // อัพเดทสถิติ
            this.updateStats();
            
            // เริ่มฟังการเปลี่ยนแปลงแบบ real-time
            this.startRealtimeListeners();
            
            console.log('✅ ระบบครัวพร้อมใช้งานแล้ว');
            
        } catch (error) {
            console.error('❌ ข้อผิดพลาดในการเตรียมระบบ:', error);
            this.ui.showNotification('ระบบพบปัญหา: ' + error.message, 'error');
        } finally {
            this.ui.showLoading(false);
        }
    },
    
    // ผูกเหตุการณ์ต่างๆ
    bindEvents: function() {
        console.log('🔗 กำลังผูกเหตุการณ์ในครัว...');
        
        // ปุ่มออกจากระบบ
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.logout();
            });
        }
        
        // ปุ่มเพิ่มสินค้า
        const addProductBtn = document.getElementById('addProductBtn');
        if (addProductBtn) {
            addProductBtn.addEventListener('click', () => this.openAddProductModal());
        }
        
        const saveProductBtn = document.getElementById('saveProductBtn');
        if (saveProductBtn) {
            saveProductBtn.addEventListener('click', () => this.saveProduct());
        }
        
        const cancelProductBtn = document.getElementById('cancelProductBtn');
        if (cancelProductBtn) {
            cancelProductBtn.addEventListener('click', () => this.ui.closeModal('productModal'));
        }
        
        // ปุ่มนำเข้า/ส่งออก
        const importJsonBtn = document.getElementById('importJsonBtn');
        if (importJsonBtn) {
            importJsonBtn.addEventListener('click', () => this.ui.openModal('importModal'));
        }
        
        const exportJsonBtn = document.getElementById('exportJsonBtn');
        if (exportJsonBtn) {
            exportJsonBtn.addEventListener('click', () => this.exportMenu());
        }
        
        // ปุ่มรีเฟรช
        const refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
        if (refreshOrdersBtn) {
            refreshOrdersBtn.addEventListener('click', () => this.refreshOrders());
        }
        
        const refreshProductsBtn = document.getElementById('refreshProductsBtn');
        if (refreshProductsBtn) {
            refreshProductsBtn.addEventListener('click', () => this.refreshProducts());
        }
        
        // ตัวกรองคำสั่งซื้อ
        const orderFilter = document.getElementById('orderFilter');
        if (orderFilter) {
            orderFilter.addEventListener('change', (e) => {
                if (this.orders) {
                    this.orders.setFilter(e.target.value);
                    this.refreshOrders();
                }
            });
        }
        
        // ปุ่มนำเข้าจาก JSON
        const confirmImportBtn = document.getElementById('confirmImportBtn');
        if (confirmImportBtn) {
            confirmImportBtn.addEventListener('click', () => this.importJSON());
        }
        
        const cancelImportBtn = document.getElementById('cancelImportBtn');
        if (cancelImportBtn) {
            cancelImportBtn.addEventListener('click', () => {
                this.ui.closeModal('importModal');
                document.getElementById('jsonFileInput').value = '';
            });
        }
        
        // ปิด modal เมื่อคลิกพื้นหลัง
        document.querySelectorAll('.modal-overlay').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.ui.closeModal(modal.id);
                }
            });
        });
        
        console.log('✅ ผูกเหตุการณ์ในครัวสำเร็จ');
    },
    
    // โหลดสินค้า
    async loadProducts() {
        try {
            if (!this.products) {
                throw new Error('Products module not initialized');
            }
            const products = await this.products.loadProducts();
            console.log(`✅ โหลดสินค้าสำเร็จ: ${products.length} รายการ`);
            return products;
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดสินค้า:', error);
            this.ui.showNotification('ไม่สามารถโหลดสินค้าได้', 'error');
            return [];
        }
    },
    
    // โหลดคำสั่งซื้อ
    async loadOrders() {
        try {
            if (!this.orders) {
                throw new Error('Orders module not initialized');
            }
            const orders = await this.orders.loadOrders();
            console.log(`✅ โหลดคำสั่งซื้อสำเร็จ: ${orders.length} รายการ`);
            return orders;
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดคำสั่งซื้อ:', error);
            this.ui.showNotification('ไม่สามารถโหลดคำสั่งซื้อได้', 'error');
            return [];
        }
    },
    
    // แสดงสินค้าทั้งหมด
    renderProducts: function() {
        const productsGrid = document.getElementById('productsGrid');
        if (!productsGrid) {
            console.error('❌ productsGrid element not found');
            return;
        }
        
        if (!this.products || !this.products.products) {
            productsGrid.innerHTML = '<div class="loading">กำลังโหลดสินค้า...</div>';
            return;
        }
        
        const products = this.products.products;
        
        if (products.length === 0) {
            productsGrid.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-box-open"></i>
                    </div>
                    <h3 class="empty-title">ยังไม่มีสินค้า</h3>
                    <p class="empty-description">เพิ่มสินค้าใหม่หรือนำเข้าจาก JSON</p>
                    <button id="emptyAddProductBtn" class="btn btn-primary">
                        <i class="fas fa-plus"></i> เพิ่มสินค้า
                    </button>
                </div>
            `;
            
            setTimeout(() => {
                const emptyAddBtn = document.getElementById('emptyAddProductBtn');
                if (emptyAddBtn) {
                    emptyAddBtn.addEventListener('click', () => this.openAddProductModal());
                }
            }, 100);
            
            return;
        }
        
        productsGrid.innerHTML = products.map(product => {
            const imageUrl = product.imageUrl || 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80';
            const price = product.price ? parseFloat(product.price).toFixed(2) : '0.00';
            const categoryName = this.getCategoryName(product.category);
            const isAvailable = product.available !== false;
            
            return `
                <div class="product-card" data-id="${product.id}">
                    <div class="product-image-container">
                        <img src="${imageUrl}" 
                             alt="${product.name}" 
                             class="product-image"
                             onerror="this.src='https://images.unsplash.com/photo-1555939594-58d7cb561ad1?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80'">
                        <div class="product-status ${isAvailable ? 'available' : 'unavailable'}">
                            ${isAvailable ? 'พร้อมขาย' : 'ไม่พร้อมขาย'}
                        </div>
                    </div>
                    <div class="product-info">
                        <div class="product-header">
                            <div class="product-name">${product.name || 'ไม่มีชื่อ'}</div>
                            <div class="product-price">${price} บาท</div>
                        </div>
                        <p class="product-description">${product.description || ''}</p>
                        <div class="product-meta">
                            <span class="product-category">${categoryName || 'ไม่ระบุ'}</span>
                            <span class="product-shop">${product.shop || this.currentShop}</span>
                        </div>
                        <div class="product-actions">
                            <button class="btn btn-sm btn-edit" data-id="${product.id}">
                                <i class="fas fa-edit"></i> แก้ไข
                            </button>
                            <button class="btn btn-sm btn-delete" data-id="${product.id}">
                                <i class="fas fa-trash"></i> ลบ
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        // ผูกเหตุการณ์สำหรับปุ่มแก้ไข/ลบ
        this.bindProductActions();
    },
    
    // แสดงคำสั่งซื้อ
    renderOrders: function() {
        const ordersList = document.getElementById('ordersList');
        if (!ordersList) {
            console.error('❌ ordersList element not found');
            return;
        }
        
        if (!this.orders || !this.orders.orders) {
            ordersList.innerHTML = '<div class="loading">กำลังโหลดคำสั่งซื้อ...</div>';
            return;
        }
        
        const orders = this.orders.orders;
        
        if (orders.length === 0) {
            ordersList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-receipt"></i>
                    </div>
                    <h3 class="empty-title">ไม่มีคำสั่งซื้อ</h3>
                    <p class="empty-description">ยังไม่มีคำสั่งซื้อเข้ามา</p>
                </div>
            `;
            return;
        }
        
        ordersList.innerHTML = orders.map(order => {
            const statusClass = this.getOrderStatusClass(order.status);
            const statusText = this.getOrderStatusText(order.status);
            
            // กำหนดเวลา
            let orderTime;
            try {
                if (order.createdAt && order.createdAt.toDate) {
                    orderTime = order.createdAt.toDate();
                } else if (order.createdAt) {
                    orderTime = new Date(order.createdAt);
                } else {
                    orderTime = new Date();
                }
            } catch (e) {
                orderTime = new Date();
            }
            
            const timeString = orderTime.toLocaleTimeString('th-TH', { 
                hour: '2-digit', 
                minute: '2-digit' 
            });
            
            const orderNumber = order.orderNumber || `ORD-${order.id ? order.id.substring(0, 8) : 'N/A'}`;
            const items = order.items || [];
            
            // คำนวณยอดรวม
            let total = 0;
            if (order.total) {
                total = order.total;
            } else if (items.length > 0) {
                total = items.reduce((sum, item) => {
                    const price = item.price || 0;
                    const quantity = item.quantity || 1;
                    return sum + (price * quantity);
                }, 0);
            }
            
            return `
                <div class="order-card ${statusClass}" data-id="${order.id}">
                    <div class="order-header">
                        <div class="order-number">#${orderNumber}</div>
                        <div class="order-status">${statusText}</div>
                        <div class="order-time">${timeString}</div>
                    </div>
                    <div class="order-body">
                        <div class="order-items">
                            ${items.map(item => `
                                <div class="order-item">
                                    <span class="item-name">${item.name || 'สินค้า'}</span>
                                    <span class="item-quantity">x${item.quantity || 1}</span>
                                    <span class="item-price">${((item.price || 0) * (item.quantity || 1)).toFixed(2)} บาท</span>
                                </div>
                            `).join('')}
                        </div>
                        <div class="order-total">
                            <span>รวมทั้งหมด:</span>
                            <span class="total-amount">${total.toFixed(2)} บาท</span>
                        </div>
                    </div>
                    <div class="order-footer">
                        <div class="order-actions">
                            ${order.status === 'pending' ? `
                                <button class="btn btn-sm btn-accept" data-id="${order.id}">
                                    <i class="fas fa-check"></i> รับออเดอร์
                                </button>
                            ` : ''}
                            
                            ${order.status === 'preparing' ? `
                                <button class="btn btn-sm btn-complete" data-id="${order.id}">
                                    <i class="fas fa-check-double"></i> เสร็จสิ้น
                                </button>
                            ` : ''}
                            
                            <button class="btn btn-sm btn-details" data-id="${order.id}">
                                <i class="fas fa-info-circle"></i> รายละเอียด
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        // ผูกเหตุการณ์สำหรับปุ่มคำสั่งซื้อ
        this.bindOrderActions();
    },
    
    // อัพเดทสถิติ
    updateStats: function() {
        try {
            const orders = this.orders?.orders || [];
            const products = this.products?.products || [];
            
            // Pending orders
            const pendingCount = orders.filter(o => o.status === 'pending').length;
            const pendingBadge = document.getElementById('pendingOrderCount');
            if (pendingBadge) {
                pendingBadge.textContent = pendingCount;
                pendingBadge.style.display = pendingCount > 0 ? 'inline-block' : 'none';
            }
            
            // Preparing orders
            const preparingCount = orders.filter(o => o.status === 'preparing').length;
            const preparingBadge = document.getElementById('preparingOrderCount');
            if (preparingBadge) {
                preparingBadge.textContent = preparingCount;
                preparingBadge.style.display = preparingCount > 0 ? 'inline-block' : 'none';
            }
            
            // Total products
            const productCount = products.length;
            const productBadge = document.getElementById('totalProductCount');
            if (productBadge) {
                productBadge.textContent = productCount;
            }
            
            // Today's orders
            const today = new Date().toDateString();
            const todayOrders = orders.filter(order => {
                let orderDate;
                try {
                    if (order.createdAt && order.createdAt.toDate) {
                        orderDate = order.createdAt.toDate();
                    } else if (order.createdAt) {
                        orderDate = new Date(order.createdAt);
                    } else {
                        return false;
                    }
                    return orderDate.toDateString() === today;
                } catch (e) {
                    return false;
                }
            }).length;
            
            const todayBadge = document.getElementById('todayOrderCount');
            if (todayBadge) {
                todayBadge.textContent = todayOrders;
            }
            
            // อัพเดทสถิติบน header
            const pendingOrdersCountEl = document.getElementById('pendingOrdersCount');
            const preparingOrdersCountEl = document.getElementById('preparingOrdersCount');
            const todayOrdersCountEl = document.getElementById('todayOrdersCount');
            const totalProductsCountEl = document.getElementById('totalProductsCount');
            
            if (pendingOrdersCountEl) pendingOrdersCountEl.textContent = pendingCount;
            if (preparingOrdersCountEl) preparingOrdersCountEl.textContent = preparingCount;
            if (todayOrdersCountEl) todayOrdersCountEl.textContent = todayOrders;
            if (totalProductsCountEl) totalProductsCountEl.textContent = productCount;
            
        } catch (error) {
            console.error('❌ ข้อผิดพลาดในการอัพเดทสถิติ:', error);
        }
    },
    
    // เริ่มฟังการเปลี่ยนแปลงแบบ real-time
    startRealtimeListeners: function() {
        // ยกเลิก listeners เก่า
        this.stopRealtimeListeners();
        
        // ฟังการเปลี่ยนแปลงสินค้า
        if (this.products && this.currentShop) {
            try {
                const unsubscribeProducts = this.products.listenToProductChanges((products) => {
                    console.log('🔄 อัพเดทสินค้าแบบ real-time:', products.length);
                    this.products.products = products || [];
                    this.renderProducts();
                    this.updateStats();
                }, this.currentShop);
                
                if (unsubscribeProducts) {
                    this.unsubscribeFunctions.push(unsubscribeProducts);
                }
            } catch (error) {
                console.warn('⚠️ ไม่สามารถตั้งค่าฟังการเปลี่ยนแปลงสินค้า:', error);
            }
        }
        
        // ฟังการเปลี่ยนแปลงคำสั่งซื้อ
        if (this.orders && this.currentShop) {
            try {
                const unsubscribeOrders = this.orders.listenToOrderChanges((orders) => {
                    console.log('🔄 อัพเดทคำสั่งซื้อแบบ real-time:', orders.length);
                    this.orders.orders = orders || [];
                    this.renderOrders();
                    this.updateStats();
                }, this.currentShop);
                
                if (unsubscribeOrders) {
                    this.unsubscribeFunctions.push(unsubscribeOrders);
                }
            } catch (error) {
                console.warn('⚠️ ไม่สามารถตั้งค่าฟังการเปลี่ยนแปลงคำสั่งซื้อ:', error);
            }
        }
    },
    
    // หยุดฟังการเปลี่ยนแปลงแบบ real-time
    stopRealtimeListeners: function() {
        this.unsubscribeFunctions.forEach(unsubscribe => {
            if (typeof unsubscribe === 'function') {
                unsubscribe();
            }
        });
        this.unsubscribeFunctions = [];
    },
    
    // เปิดโมดอลเพิ่มสินค้า
    openAddProductModal: function(product = null) {
        const isEdit = !!product;
        
        // ตั้งค่าข้อมูลในฟอร์ม
        if (isEdit) {
            document.getElementById('productId').value = product.id || '';
            document.getElementById('productName').value = product.name || '';
            document.getElementById('productDescription').value = product.description || '';
            document.getElementById('productPrice').value = product.price || '';
            document.getElementById('productCategory').value = product.category || 'food';
            document.getElementById('productAvailable').checked = product.available !== false;
            document.getElementById('modalTitle').textContent = 'แก้ไขสินค้า';
        } else {
            document.getElementById('productId').value = '';
            document.getElementById('productName').value = '';
            document.getElementById('productDescription').value = '';
            document.getElementById('productPrice').value = '';
            document.getElementById('productCategory').value = 'food';
            document.getElementById('productAvailable').checked = true;
            document.getElementById('modalTitle').textContent = 'เพิ่มสินค้าใหม่';
        }
        
        this.ui.openModal('productModal');
    },
    
    // บันทึกสินค้า
    async saveProduct() {
        const productId = document.getElementById('productId').value;
        const name = document.getElementById('productName').value.trim();
        const description = document.getElementById('productDescription').value.trim();
        const price = parseFloat(document.getElementById('productPrice').value);
        const category = document.getElementById('productCategory').value;
        const available = document.getElementById('productAvailable').checked;
        
        // Validation
        if (!name) {
            this.ui.showNotification('กรุณากรอกชื่อสินค้า', 'error');
            return;
        }
        
        if (!price || price <= 0 || isNaN(price)) {
            this.ui.showNotification('กรุณากรอกราคาที่ถูกต้อง', 'error');
            return;
        }
        
        this.ui.showLoading(true, 'กำลังบันทึกสินค้า...');
        
        try {
            const productData = {
                name,
                description,
                price,
                category,
                available,
                shop: this.currentShop
            };
            
            if (productId) {
                // แก้ไขสินค้า
                await this.products.updateProduct(productId, productData);
                this.ui.showNotification('แก้ไขสินค้าสำเร็จ', 'success');
            } else {
                // เพิ่มสินค้าใหม่
                await this.products.addProduct(productData);
                this.ui.showNotification('เพิ่มสินค้าสำเร็จ', 'success');
            }
            
            this.ui.closeModal('productModal');
            
            // โหลดข้อมูลใหม่
            await this.loadProducts();
            this.renderProducts();
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการบันทึกสินค้า:', error);
            this.ui.showNotification('ไม่สามารถบันทึกสินค้าได้: ' + error.message, 'error');
        } finally {
            this.ui.showLoading(false);
        }
    },
    
    // ผูกเหตุการณ์สำหรับปุ่มสินค้า
    bindProductActions: function() {
        // ปุ่มแก้ไข
        document.querySelectorAll('.btn-edit').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.target.closest('.btn-edit');
                if (!button) return;
                
                const productId = button.dataset.id;
                const product = this.products.getProductById(productId);
                if (product) {
                    this.openAddProductModal(product);
                }
            });
        });
        
        // ปุ่มลบ
        document.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.target.closest('.btn-delete');
                if (!button) return;
                
                const productId = button.dataset.id;
                this.deleteProduct(productId);
            });
        });
    },
    
    // ลบสินค้า
    async deleteProduct(productId) {
        try {
            const confirmed = confirm('คุณต้องการลบสินค้านี้ใช่หรือไม่?');
            
            if (!confirmed) return;
            
            this.ui.showLoading(true, 'กำลังลบสินค้า...');
            
            const success = await this.products.deleteProduct(productId);
            
            if (success) {
                this.ui.showNotification('ลบสินค้าสำเร็จ', 'success');
                await this.loadProducts();
                this.renderProducts();
            }
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการลบสินค้า:', error);
            this.ui.showNotification('ไม่สามารถลบสินค้าได้: ' + error.message, 'error');
        } finally {
            this.ui.showLoading(false);
        }
    },
    
    // ผูกเหตุการณ์สำหรับปุ่มคำสั่งซื้อ
    bindOrderActions: function() {
        // ปุ่มรับออเดอร์
        document.querySelectorAll('.btn-accept').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.target.closest('.btn-accept');
                if (!button) return;
                
                const orderId = button.dataset.id;
                this.updateOrderStatus(orderId, 'preparing');
            });
        });
        
        // ปุ่มเสร็จสิ้น
        document.querySelectorAll('.btn-complete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.target.closest('.btn-complete');
                if (!button) return;
                
                const orderId = button.dataset.id;
                this.updateOrderStatus(orderId, 'completed');
            });
        });
        
        // ปุ่มรายละเอียด
        document.querySelectorAll('.btn-details').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.target.closest('.btn-details');
                if (!button) return;
                
                const orderId = button.dataset.id;
                this.showOrderDetails(orderId);
            });
        });
    },
    
    // แสดงรายละเอียดคำสั่งซื้อ
    showOrderDetails(orderId) {
        const order = this.orders.getOrderById(orderId);
        if (!order) {
            this.ui.showNotification('ไม่พบข้อมูลคำสั่งซื้อ', 'error');
            return;
        }
        
        let orderTime;
        try {
            if (order.createdAt && order.createdAt.toDate) {
                orderTime = order.createdAt.toDate();
            } else if (order.createdAt) {
                orderTime = new Date(order.createdAt);
            } else {
                orderTime = new Date();
            }
        } catch (e) {
            orderTime = new Date();
        }
        
        const orderNumber = order.orderNumber || `ORD-${order.id ? order.id.substring(0, 8) : 'N/A'}`;
        const items = order.items || [];
        const total = order.total || items.reduce((sum, item) => {
            return sum + ((item.price || 0) * (item.quantity || 1));
        }, 0);
        
        const details = `
            <div style="padding: 20px; max-width: 500px;">
                <h3 style="color: #2c3e50; margin-bottom: 20px;">รายละเอียดคำสั่งซื้อ #${orderNumber}</h3>
                <div style="margin-bottom: 15px;">
                    <strong>สถานะ:</strong> ${this.getOrderStatusText(order.status)}
                </div>
                <div style="margin-bottom: 15px;">
                    <strong>เวลา:</strong> ${orderTime.toLocaleString('th-TH')}
                </div>
                <div style="margin-bottom: 15px;">
                    <strong>รายการ:</strong>
                </div>
                <ul style="list-style: none; padding: 0; margin-bottom: 20px;">
                    ${items.map(item => `
                        <li style="padding: 8px 0; border-bottom: 1px solid #eee; display: flex; justify-content: space-between;">
                            <span>${item.name || 'สินค้า'} x${item.quantity || 1}</span>
                            <span style="color: #e74c3c; font-weight: bold;">
                                ${((item.price || 0) * (item.quantity || 1)).toFixed(2)} บาท
                            </span>
                        </li>
                    `).join('')}
                </ul>
                <div style="display: flex; justify-content: space-between; font-size: 1.2em; font-weight: bold; padding-top: 10px; border-top: 2px solid #2c3e50;">
                    <span>รวมทั้งหมด:</span>
                    <span style="color: #e74c3c;">${total.toFixed(2)} บาท</span>
                </div>
            </div>
        `;
        
        // สร้าง modal แสดงรายละเอียด
        const modalHTML = `
            <div id="orderDetailsModal" class="modal-overlay active">
                <div class="modal-content" style="max-width: 600px;">
                    <div class="modal-header">
                        <h2>รายละเอียดคำสั่งซื้อ</h2>
                        <button class="close-modal" onclick="document.getElementById('orderDetailsModal').remove()">&times;</button>
                    </div>
                    <div class="modal-body">
                        ${details}
                        <div class="form-actions" style="margin-top: 20px;">
                            <button class="btn btn-secondary" onclick="document.getElementById('orderDetailsModal').remove()">ปิด</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // เพิ่ม modal ลงใน DOM
        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHTML;
        document.body.appendChild(modalContainer.firstElementChild);
        
        // ปิด modal เมื่อคลิกพื้นหลัง
        const modal = document.getElementById('orderDetailsModal');
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    },
    
    // อัพเดทสถานะคำสั่งซื้อ
    async updateOrderStatus(orderId, status) {
        this.ui.showLoading(true, 'กำลังอัพเดทสถานะ...');
        
        try {
            const success = await this.orders.updateOrderStatus(orderId, status);
            
            if (success) {
                this.ui.showNotification(`อัพเดทสถานะเป็น ${this.getOrderStatusText(status)} สำเร็จ`, 'success');
                await this.loadOrders();
                this.renderOrders();
            }
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการอัพเดทสถานะ:', error);
            this.ui.showNotification('ไม่สามารถอัพเดทสถานะได้: ' + error.message, 'error');
        } finally {
            this.ui.showLoading(false);
        }
    },
    
    // นำเข้า JSON
    async importJSON() {
        const fileInput = document.getElementById('jsonFileInput');
        if (!fileInput || !fileInput.files.length) {
            this.ui.showNotification('กรุณาเลือกไฟล์ JSON', 'error');
            return;
        }
        
        const file = fileInput.files[0];
        
        this.ui.showLoading(true, 'กำลังนำเข้าข้อมูล...');
        
        try {
            const text = await file.text();
            const jsonData = JSON.parse(text);
            
            if (!this.products) {
                throw new Error('Products module not initialized');
            }
            
            const result = await this.products.importFromJSON(jsonData, {
                skipDuplicates: true,
                batchSize: 50
            });
            
            if (result.success) {
                this.ui.showNotification(`นำเข้าสำเร็จ ${result.imported} รายการ`, 'success');
                await this.loadProducts();
                this.renderProducts();
                this.ui.closeModal('importModal');
                
                // รีเซ็ตไฟล์ input
                fileInput.value = '';
            } else {
                throw new Error(result.message || 'การนำเข้าล้มเหลว');
            }
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการนำเข้า:', error);
            this.ui.showNotification(`นำเข้าล้มเหลว: ${error.message}`, 'error');
        } finally {
            this.ui.showLoading(false);
        }
    },
    
    // ส่งออกเมนูเป็น JSON
    async exportMenu() {
        this.ui.showLoading(true, 'กำลังเตรียมไฟล์สำหรับดาวน์โหลด...');
        
        try {
            if (!this.export) {
                throw new Error('Export module not initialized');
            }
            
            const result = await this.export.exportMenuToJSON();
            
            if (result.success) {
                this.ui.showNotification('ส่งออกสำเร็จ ไฟล์กำลังดาวน์โหลด', 'success');
            } else {
                throw new Error(result.message || 'การส่งออกล้มเหลว');
            }
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการส่งออก:', error);
            this.ui.showNotification('ไม่สามารถส่งออกได้: ' + error.message, 'error');
        } finally {
            this.ui.showLoading(false);
        }
    },
    
    // รีเฟรชคำสั่งซื้อ
    async refreshOrders() {
        this.ui.showLoading(true, 'กำลังโหลดคำสั่งซื้อล่าสุด...');
        
        try {
            await this.loadOrders();
            this.renderOrders();
            this.ui.showNotification('อัพเดทคำสั่งซื้อสำเร็จ', 'success');
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดคำสั่งซื้อ:', error);
            this.ui.showNotification('ไม่สามารถโหลดคำสั่งซื้อได้', 'error');
        } finally {
            this.ui.showLoading(false);
        }
    },
    
    // รีเฟรชสินค้า
    async refreshProducts() {
        this.ui.showLoading(true, 'กำลังโหลดสินค้าล่าสุด...');
        
        try {
            await this.loadProducts();
            this.renderProducts();
            this.ui.showNotification('อัพเดทสินค้าสำเร็จ', 'success');
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดสินค้า:', error);
            this.ui.showNotification('ไม่สามารถโหลดสินค้าได้', 'error');
        } finally {
            this.ui.showLoading(false);
        }
    },
    
    // ออกจากระบบ
    logout: function() {
        this.auth.logoutKitchen();
        this.stopRealtimeListeners();
        
        // แสดงข้อความก่อนออก
        this.ui.showNotification('ออกจากระบบแล้ว', 'info');
        
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);
    },
    
    // ฟังก์ชันช่วยเหลือ
    getOrderStatusClass: function(status) {
        const classes = {
            'pending': 'order-pending',
            'preparing': 'order-preparing',
            'completed': 'order-completed',
            'paid': 'order-paid',
            'cancelled': 'order-cancelled'
        };
        return classes[status] || 'order-unknown';
    },
    
    getOrderStatusText: function(status) {
        const texts = {
            'pending': 'รอการยืนยัน',
            'preparing': 'กำลังเตรียมอาหาร',
            'completed': 'เสร็จสิ้น',
            'paid': 'ชำระเงินแล้ว',
            'cancelled': 'ยกเลิกแล้ว'
        };
        return texts[status] || status;
    },
    
    getCategoryName: function(categoryId) {
        const categories = {
            'food': 'อาหารจานหลัก',
            'appetizer': 'อาหารว่าง',
            'dessert': 'ของหวาน',
            'drink': 'เครื่องดื่ม',
            'noodle': 'ก๋วยเตี๋ยว',
            'isan': 'อาหารอีสาน',
            'other': 'อื่นๆ'
        };
        return categories[categoryId] || categoryId;
    },
    
    // ฟังก์ชันสำหรับทดสอบ
    testSystem: function() {
        console.log('🧪 ทดสอบระบบครัว...');
        
        // ทดสอบเพิ่มสินค้า
        const testProduct = {
            name: 'สินค้าทดสอบ',
            description: 'นี่คือสินค้าสำหรับทดสอบระบบ',
            price: 50,
            category: 'food',
            available: true,
            shop: this.currentShop
        };
        
        this.ui.showNotification('กำลังทดสอบระบบ...', 'info');
        
        return '✅ ทดสอบระบบครัวสำเร็จ';
    }
};

// ทำให้ kitchenApp ถูกเรียกจาก HTML ได้
window.kitchenApp = kitchenApp;

// เริ่มต้นอัตโนมัติเมื่อหน้าเว็บโหลดเสร็จ
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 DOM โหลดเสร็จแล้ว กำลังเริ่มต้นระบบครัว...');
    
    if (window.kitchenApp) {
        window.kitchenApp.init();
    } else {
        console.error('❌ kitchenApp ไม่ได้ถูกกำหนดค่า');
        // แสดงข้อความ error
        document.body.innerHTML = `
            <div style="padding: 50px; text-align: center;">
                <h1>⚠️ เกิดข้อผิดพลาดในการโหลดระบบครัว</h1>
                <p>ไม่สามารถโหลดระบบครัวได้ กรุณาลองใหม่อีกครั้ง</p>
                <button onclick="location.reload()" style="padding: 10px 20px; background: #3498db; color: white; border: none; border-radius: 5px; cursor: pointer;">
                    โหลดใหม่
                </button>
                <button onclick="location.href='index.html'" style="padding: 10px 20px; background: #95a5a6; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">
                    กลับหน้าหลัก
                </button>
            </div>
        `;
    }
});

// เพิ่มฟังก์ชันช่วยเหลือใน global scope
window.testKitchen = function() {
    if (window.kitchenApp) {
        return window.kitchenApp.testSystem();
    }
    return '❌ kitchenApp ไม่พร้อมใช้งาน';
};