/**
 * โมดูลจัดการส่วนแสดงผล (UI) สำหรับระบบครัว
 * ดูแลการแสดงผลและการโต้ตอบกับผู้ใช้ในระบบครัว
 */

class UIModuleKitchen {
    constructor() {
        this.activeModals = new Set();
        this.notifications = [];
    }

    /**
     * เพิ่ม event listener
     * @param {string} selector - CSS selector
     * @param {string} event - ชื่อ event
     * @param {Function} handler - ฟังก์ชันจัดการ event
     * @returns {boolean} สำเร็จหรือไม่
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
     * เพิ่ม event listeners หลายตัวพร้อมกัน
     * @param {Array} events - อาร์เรย์ของ [selector, event, handler]
     * @returns {number} จำนวน event ที่ผูกสำเร็จ
     */
    addEvents(events) {
        let successCount = 0;
        
        events.forEach(([selector, event, handler]) => {
            if (this.addEvent(selector, event, handler)) {
                successCount++;
            }
        });
        
        return successCount;
    }

    /**
     * เปิด modal
     * @param {string} modalId - ID ของ modal
     */
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            this.activeModals.add(modalId);
            
            // ป้องกันการ scroll หน้าเว็บ
            document.body.style.overflow = 'hidden';
            
            console.log(`✅ Modal opened: ${modalId}`);
            
            // Focus element แรกที่สามารถ focus ได้
            setTimeout(() => {
                const focusableElements = modal.querySelectorAll(
                    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
                );
                if (focusableElements.length > 0) {
                    focusableElements[0].focus();
                }
            }, 100);
        } else {
            console.error(`❌ Modal not found: ${modalId}`);
        }
    }

    /**
     * ปิด modal
     * @param {string} modalId - ID ของ modal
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
     * ปิด modal ทั้งหมด
     */
    closeAllModals() {
        this.activeModals.forEach(modalId => {
            this.closeModal(modalId);
        });
    }

    /**
     * แสดง notification
     * @param {string} message - ข้อความ
     * @param {string} type - ประเภท (success, error, info, warning)
     * @param {number} duration - เวลาแสดงผล (มิลลิวินาที)
     * @returns {string} ID ของ notification
     */
    showNotification(message, type = 'info', duration = 5000) {
        const notificationId = 'notification-' + Date.now();
        
        // สร้าง element notification
        const notification = document.createElement('div');
        notification.id = notificationId;
        notification.className = `notification notification-${type}`;
        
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
                <i class="fas fa-${color.icon}"></i>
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
     * @param {string} notificationId - ID ของ notification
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
     * @param {boolean} show - แสดงหรือซ่อน
     * @param {string} message - ข้อความ loading
     */
    showLoading(show = true, message = 'กำลังโหลด...') {
        let loadingEl = document.getElementById('global-loading');
        
        if (show) {
            if (!loadingEl) {
                loadingEl = document.createElement('div');
                loadingEl.id = 'global-loading';
                loadingEl.innerHTML = `
                    <div class="loading-overlay">
                        <div class="loading-spinner"></div>
                        <div class="loading-text">${message}</div>
                    </div>
                `;
                
                // สไตล์ loading
                loadingEl.style.cssText = `
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(0, 0, 0, 0.7);
                    z-index: 9998;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    flex-direction: column;
                `;
                
                document.body.appendChild(loadingEl);
            } else {
                // อัพเดทข้อความถ้ามี
                const loadingText = loadingEl.querySelector('.loading-text');
                if (loadingText) {
                    loadingText.textContent = message;
                }
            }
            loadingEl.style.display = 'flex';
        } else if (loadingEl) {
            loadingEl.style.display = 'none';
        }
    }

    /**
     * แสดงข้อความว่างเปล่า
     * @param {string} message - ข้อความ
     * @param {string} icon - ไอคอน FontAwesome
     * @param {string} subMessage - ข้อความรอง
     * @returns {string} HTML สำหรับข้อความว่างเปล่า
     */
    renderEmptyMessage(message = 'ไม่มีข้อมูล', icon = 'fa-inbox', subMessage = 'กรุณาลองใหม่อีกครั้ง') {
        return `
            <div class="empty-state">
                <i class="fas ${icon}"></i>
                <h3>${message}</h3>
                <p>${subMessage}</p>
            </div>
        `;
    }

    /**
     * แสดงข้อผิดพลาด
     * @param {string} message - ข้อความผิดพลาด
     * @param {string} details - รายละเอียดเพิ่มเติม
     * @param {Function} retryCallback - ฟังก์ชันเรียกกลับเมื่อกดปุ่มลองอีกครั้ง
     * @returns {string} HTML สำหรับแสดงข้อผิดพลาด
     */
    renderError(message = 'เกิดข้อผิดพลาด', details = '', retryCallback = null) {
        const retryButton = retryCallback ? 
            `<button class="btn btn-primary retry-btn">ลองอีกครั้ง</button>` : '';
        
        const errorHTML = `
            <div class="error-state">
                <i class="fas fa-exclamation-triangle"></i>
                <h3>${message}</h3>
                ${details ? `<p>${details}</p>` : ''}
                ${retryButton}
            </div>
        `;
        
        return errorHTML;
    }

    /**
     * แสดง dialog ยืนยัน
     * @param {string} message - ข้อความ
     * @param {string} title - หัวข้อ
     * @param {Function} onConfirm - ฟังก์ชันเรียกกลับเมื่อยืนยัน
     * @param {Function} onCancel - ฟังก์ชันเรียกกลับเมื่อยกเลิก
     */
    showConfirmDialog(message, title = 'ยืนยันการดำเนินการ', onConfirm = null, onCancel = null) {
        const dialogId = 'confirm-dialog-' + Date.now();
        
        const dialogHTML = `
            <div id="${dialogId}" class="modal-overlay active">
                <div class="modal-content" style="max-width: 400px;">
                    <div class="modal-header">
                        <h2>${title}</h2>
                        <button class="close-modal">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div style="padding: 20px; text-align: center;">
                            <div style="font-size: 3rem; color: #f39c12; margin-bottom: 15px;">
                                <i class="fas fa-question-circle"></i>
                            </div>
                            <p style="font-size: 1.1rem; line-height: 1.6; margin-bottom: 25px;">
                                ${message}
                            </p>
                            <div class="form-actions">
                                <button class="btn btn-secondary cancel-btn">ยกเลิก</button>
                                <button class="btn btn-primary confirm-btn">ยืนยัน</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        const dialogElement = document.createElement('div');
        dialogElement.innerHTML = dialogHTML;
        document.body.appendChild(dialogElement.firstElementChild);
        
        const dialog = document.getElementById(dialogId);
        
        // ผูกเหตุการณ์ปุ่ม
        dialog.querySelector('.close-modal').addEventListener('click', () => {
            dialog.remove();
            if (onCancel) onCancel();
        });
        
        dialog.querySelector('.cancel-btn').addEventListener('click', () => {
            dialog.remove();
            if (onCancel) onCancel();
        });
        
        dialog.querySelector('.confirm-btn').addEventListener('click', () => {
            dialog.remove();
            if (onConfirm) onConfirm();
        });
        
        // ปิดเมื่อคลิกนอกพื้นที่
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) {
                dialog.remove();
                if (onCancel) onCancel();
            }
        });
        
        return dialogId;
    }

    /**
     * แสดง toast message
     * @param {string} message - ข้อความ
     * @param {string} type - ประเภท (success, error, info, warning)
     * @param {number} duration - เวลาแสดงผล
     */
    showToast(message, type = 'info', duration = 3000) {
        const toastId = 'toast-' + Date.now();
        
        const toast = document.createElement('div');
        toast.id = toastId;
        toast.className = `toast toast-${type}`;
        
        const colors = {
            'success': '#2ecc71',
            'error': '#e74c3c',
            'warning': '#f39c12',
            'info': '#3498db'
        };
        
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : 
                                   type === 'error' ? 'exclamation-circle' : 
                                   type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
        `;
        
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: ${colors[type] || colors.info};
            color: white;
            padding: 12px 24px;
            border-radius: 25px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 9997;
            animation: toastSlideUp 0.3s ease-out;
            display: flex;
            align-items: center;
            gap: 10px;
            min-width: 200px;
            max-width: 90%;
        `;
        
        document.body.appendChild(toast);
        
        // ปิดอัตโนมัติ
        setTimeout(() => {
            toast.style.animation = 'toastSlideDown 0.3s ease-out';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.remove();
                }
            }, 300);
        }, duration);
        
        return toastId;
    }

    /**
     * สร้างตัวนับเวลาถอยหลัง
     * @param {HTMLElement} element - Element ที่จะแสดงตัวนับเวลา
     * @param {number} seconds - จำนวนวินาที
     * @param {Function} onComplete - ฟังก์ชันเรียกกลับเมื่อนับเวลาเสร็จ
     * @returns {Object} ข้อมูลตัวนับเวลา
     */
    createCountdown(element, seconds, onComplete = null) {
        let remainingSeconds = seconds;
        
        const updateDisplay = () => {
            const minutes = Math.floor(remainingSeconds / 60);
            const secs = remainingSeconds % 60;
            
            if (element) {
                element.textContent = `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
                
                // เปลี่ยนสีเมื่อใกล้หมดเวลา
                if (remainingSeconds <= 60) {
                    element.style.color = '#e74c3c';
                    element.style.fontWeight = 'bold';
                } else if (remainingSeconds <= 300) {
                    element.style.color = '#f39c12';
                }
            }
        };
        
        updateDisplay();
        
        const interval = setInterval(() => {
            remainingSeconds--;
            
            if (remainingSeconds <= 0) {
                clearInterval(interval);
                if (onComplete) onComplete();
            }
            
            updateDisplay();
        }, 1000);
        
        return {
            stop: () => {
                clearInterval(interval);
            },
            getRemaining: () => remainingSeconds,
            updateDisplay: updateDisplay
        };
    }
}

export default UIModuleKitchen;