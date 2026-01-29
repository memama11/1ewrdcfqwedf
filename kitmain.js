/**
 * โมดูลจัดการส่วนแสดงผล (UI) สำหรับระบบครัว
 */

class UIModuleKitchen {
    constructor() {
        this.activeModals = new Set();
        this.notifications = [];
        console.log('🎨 UIModuleKitchen initialized');
    }

    /**
     * เพิ่ม event listener
     */
    addEvent(selector, event, handler) {
        try {
            const element = document.querySelector(selector);
            if (element) {
                element.addEventListener(event, handler);
                return true;
            } else {
                console.warn(`⚠️ Element not found: ${selector}`);
                return false;
            }
        } catch (error) {
            console.error(`❌ Error adding event to ${selector}:`, error);
            return false;
        }
    }

    /**
     * เปิด modal
     */
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            this.activeModals.add(modalId);
            document.body.style.overflow = 'hidden';
            console.log(`✅ Modal opened: ${modalId}`);
        } else {
            console.error(`❌ Modal not found: ${modalId}`);
        }
    }

    /**
     * ปิด modal
     */
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            this.activeModals.delete(modalId);
            
            if (this.activeModals.size === 0) {
                document.body.style.overflow = '';
            }
            
            console.log(`✅ Modal closed: ${modalId}`);
        }
    }

    /**
     * แสดง notification
     */
    showNotification(message, type = 'info', duration = 3000) {
        const notificationId = 'notification-' + Date.now();
        
        // สร้าง element notification
        const notification = document.createElement('div');
        notification.id = notificationId;
        notification.className = 'notification';
        
        // กำหนดสีตามประเภท
        const colors = {
            'success': { bg: '#2ecc71', border: '#27ae60', icon: 'check-circle' },
            'error': { bg: '#e74c3c', border: '#c0392b', icon: 'exclamation-circle' },
            'warning': { bg: '#f39c12', border: '#d68910', icon: 'exclamation-triangle' },
            'info': { bg: '#3498db', border: '#2980b9', icon: 'info-circle' }
        };
        
        const color = colors[type] || colors.info;
        
        notification.innerHTML = `
            <div class="notification-content" style="
                background: ${color.bg};
                color: white;
                padding: 12px 20px;
                border-radius: 8px;
                display: flex;
                align-items: center;
                gap: 10px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            ">
                <i class="fas fa-${color.icon}" style="font-size: 1.2rem;"></i>
                <span>${message}</span>
                <button onclick="document.getElementById('${notificationId}').remove()" 
                        style="background: none; border: none; color: white; font-size: 1.5rem; margin-left: auto; cursor: pointer;">
                    &times;
                </button>
            </div>
        `;
        
        // สไตล์ notification container
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 9999;
            animation: slideIn 0.3s ease-out;
        `;
        
        // เพิ่ม CSS animation
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
        
        // เพิ่มลงใน DOM
        document.body.appendChild(notification);
        this.notifications.push(notificationId);
        
        // ปิดอัตโนมัติหลังจากเวลาที่กำหนด
        if (duration > 0) {
            setTimeout(() => {
                const notif = document.getElementById(notificationId);
                if (notif) {
                    notif.style.animation = 'slideOut 0.3s ease-out';
                    setTimeout(() => {
                        if (notif.parentNode) {
                            notif.remove();
                        }
                    }, 300);
                }
            }, duration);
        }
        
        return notificationId;
    }

    /**
     * แสดง loading
     */
    showLoading(show = true, message = 'กำลังโหลด...') {
        let loadingEl = document.getElementById('globalLoading');
        
        if (show) {
            if (!loadingEl) {
                loadingEl = document.createElement('div');
                loadingEl.id = 'globalLoading';
                loadingEl.innerHTML = `
                    <div style="
                        position: fixed;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;
                        background: rgba(0,0,0,0.7);
                        z-index: 9998;
                        display: flex;
                        flex-direction: column;
                        justify-content: center;
                        align-items: center;
                    ">
                        <div class="loading-spinner" style="
                            border: 4px solid #f3f3f3;
                            border-top: 4px solid #3498db;
                            border-radius: 50%;
                            width: 50px;
                            height: 50px;
                            animation: spin 1s linear infinite;
                            margin-bottom: 15px;
                        "></div>
                        <div class="loading-text" style="
                            color: white;
                            font-size: 16px;
                        ">${message}</div>
                    </div>
                `;
                
                // เพิ่ม CSS animation
                const style = document.createElement('style');
                style.textContent = `
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `;
                document.head.appendChild(style);
                
                document.body.appendChild(loadingEl);
            }
            loadingEl.style.display = 'flex';
        } else if (loadingEl) {
            loadingEl.style.display = 'none';
        }
    }

    /**
     * แสดงข้อความว่างเปล่า
     */
    renderEmptyMessage(message = 'ไม่มีข้อมูล', icon = 'fa-inbox', subMessage = 'กรุณาลองใหม่อีกครั้ง', options = {}) {
        const actionButton = options.actionButton ? `
            <button class="btn btn-primary empty-action-btn" ${options.actionId ? `id="${options.actionId}"` : ''}>
                ${options.actionIcon ? `<i class="fas ${options.actionIcon}"></i>` : ''}
                ${options.actionText || 'ดำเนินการ'}
            </button>
        ` : '';
        
        return `
            <div class="empty-state" ${options.id ? `id="${options.id}"` : ''}>
                <div class="empty-icon">
                    <i class="fas ${icon}"></i>
                </div>
                <h3 class="empty-title">${message}</h3>
                <p class="empty-description">${subMessage}</p>
                ${actionButton}
            </div>
        `;
    }
}

export default UIModuleKitchen;