/**
 * โมดูลจัดการส่วนแสดงผล (UI)
 * ดูแลการแสดงผลและการโต้ตอบกับผู้ใช้
 */

class UIModule {
    constructor() {
        this.activeModals = new Set();
        this.notifications = [];
        this.toasts = [];
    }

    /**
     * เพิ่ม event listener
     */
    addEvent(selector, event, handler) {
        const element = document.querySelector(selector);
        if (element) {
            element.addEventListener(event, handler);
            return true;
        }
        console.warn(`⚠️ Element ${selector} not found for event ${event}`);
        return false;
    }

    /**
     * เปิด modal
     */
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            this.activeModals.add(modalId);
            
            // ป้องกันการ scroll หน้าเว็บ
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
            
            // คืนการ scroll หน้าเว็บ
            if (this.activeModals.size === 0) {
                document.body.style.overflow = '';
            }
            
            console.log(`✅ Modal closed: ${modalId}`);
        }
    }

    /**
     * แสดง notification
     */
    showNotification(message, type = 'info', duration = 5000) {
        const notificationId = 'notification-' + Date.now();
        
        // สร้าง element notification
        const notification = document.createElement('div');
        notification.id = notificationId;
        notification.className = `notification notification-${type}`;
        notification.setAttribute('role', 'alert');
        notification.setAttribute('aria-live', 'assertive');
        
        // กำหนดสีตามประเภท
        const colors = {
            'success': { bg: '#2ecc71', border: '#27ae60', icon: 'check-circle' },
            'error': { bg: '#e74c3c', border: '#c0392b', icon: 'exclamation-circle' },
            'warning': { bg: '#f39c12', border: '#d68910', icon: 'exclamation-triangle' },
            'info': { bg: '#3498db', border: '#2980b9', icon: 'info-circle' }
        };
        
        const color = colors[type] || colors.info;
        
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas fa-${color.icon}" aria-hidden="true"></i>
                <span class="notification-message">${message}</span>
                <button class="notification-close" aria-label="ปิด">&times;</button>
            </div>
        `;
        
        // สไตล์ inline
        notification.style.cssText = `
            position: fixed;
            top: ${20 + (this.notifications.length * 70)}px;
            right: 20px;
            background: ${color.bg};
            border-left: 4px solid ${color.border};
            color: white;
            padding: 15px;
            border-radius: 10px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            z-index: 9999;
            animation: slideIn 0.3s ease-out;
            max-width: 300px;
            transition: top 0.3s ease;
        `;
        
        // เพิ่มลงใน DOM
        document.body.appendChild(notification);
        this.notifications.push(notificationId);
        
        // ผูก event สำหรับปุ่มปิด
        const closeBtn = notification.querySelector('.notification-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.closeNotification(notificationId);
            });
        }
        
        // ปิดอัตโนมัติหลังจากเวลาที่กำหนด
        if (duration > 0) {
            setTimeout(() => {
                this.closeNotification(notificationId);
            }, duration);
        }
        
        return notificationId;
    }

    /**
     * ปิด notification
     */
    closeNotification(notificationId) {
        const notification = document.getElementById(notificationId);
        if (notification) {
            notification.style.animation = 'slideOut 0.3s ease-out';
            
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                    
                    // ลบออกจากอาร์เรย์
                    const index = this.notifications.indexOf(notificationId);
                    if (index > -1) {
                        this.notifications.splice(index, 1);
                    }
                    
                    // อัพเดทตำแหน่ง notification อื่นๆ
                    this.updateNotificationPositions();
                }
            }, 300);
        }
    }

    /**
     * อัพเดทตำแหน่ง notification
     */
    updateNotificationPositions() {
        this.notifications.forEach((id, index) => {
            const notification = document.getElementById(id);
            if (notification) {
                notification.style.top = `${20 + (index * 70)}px`;
            }
        });
    }

    /**
     * แสดง loading spinner
     */
    showLoading(show = true, message = 'กำลังโหลด...', options = {}) {
        let loadingEl = document.getElementById('global-loading');
        
        if (show) {
            if (!loadingEl) {
                loadingEl = document.createElement('div');
                loadingEl.id = 'global-loading';
                loadingEl.setAttribute('role', 'status');
                loadingEl.setAttribute('aria-live', 'polite');
                
                const overlayStyle = options.overlayStyle || 'rgba(0, 0, 0, 0.7)';
                const spinnerColor = options.spinnerColor || '#3498db';
                
                loadingEl.innerHTML = `
                    <div class="loading-overlay">
                        <div class="loading-spinner"></div>
                        <div class="loading-text">${message}</div>
                        ${options.subText ? `<div class="loading-subtext">${options.subText}</div>` : ''}
                    </div>
                `;
                
                // สไตล์ loading
                loadingEl.style.cssText = `
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: ${overlayStyle};
                    z-index: 9998;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    flex-direction: column;
                `;
                
                // สไตล์ spinner
                const styleEl = document.createElement('style');
                styleEl.textContent = `
                    #global-loading .loading-spinner {
                        border: 4px solid #f3f3f3;
                        border-top: 4px solid ${spinnerColor};
                        border-radius: 50%;
                        width: 40px;
                        height: 40px;
                        animation: spin 1s linear infinite;
                        margin: 0 auto 15px;
                    }
                    
                    #global-loading .loading-text {
                        color: #fff;
                        font-size: 16px;
                        margin-top: 10px;
                        text-align: center;
                    }
                    
                    #global-loading .loading-subtext {
                        color: #ddd;
                        font-size: 14px;
                        margin-top: 5px;
                        text-align: center;
                    }
                    
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `;
                
                document.head.appendChild(styleEl);
                document.body.appendChild(loadingEl);
            } else {
                // อัพเดทข้อความถ้ามี
                const loadingText = loadingEl.querySelector('.loading-text');
                if (loadingText) {
                    loadingText.textContent = message;
                }
                
                const loadingSubtext = loadingEl.querySelector('.loading-subtext');
                if (loadingSubtext && options.subText) {
                    loadingSubtext.textContent = options.subText;
                }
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

    /**
     * แสดงข้อผิดพลาด
     */
    renderError(message = 'เกิดข้อผิดพลาด', details = '', options = {}) {
        const retryButton = options.retryCallback ? 
            `<button class="btn btn-primary retry-btn" ${options.retryId ? `id="${options.retryId}"` : ''}>ลองอีกครั้ง</button>` : '';
        
        const contactSupport = options.showSupport ? 
            `<div class="error-support">
                <p>หากปัญหาเกิดขึ้นซ้ำ กรุณาติดต่อผู้ดูแลระบบ</p>
                <button class="btn btn-secondary contact-support-btn">
                    <i class="fas fa-headset"></i> ติดต่อผู้ดูแล
                </button>
            </div>` : '';
        
        const errorHTML = `
            <div class="error-state" ${options.id ? `id="${options.id}"` : ''}>
                <div class="error-icon">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <h3 class="error-title">${message}</h3>
                ${details ? `<p class="error-details">${details}</p>` : ''}
                <div class="error-actions">
                    ${retryButton}
                    ${contactSupport}
                </div>
            </div>
        `;
        
        return errorHTML;
    }
}

export default UIModule;