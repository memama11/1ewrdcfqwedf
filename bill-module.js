
/**
 * โมดูลจัดการบิลและใบเสร็จ
 */

class BillModule {
    constructor() {
        this.bills = [];
        this.loadBills();
    }
    
    /**
     * สร้างบิลใหม่
     */
    createBill(cart, shopName, paymentMethod = 'cash') {
        const billNumber = this.generateBillNumber();
        const now = new Date();
        
        const bill = {
            billNumber: billNumber,
            date: now.toISOString(),
            shop: shopName,
            items: cart.getCart(),
            subtotal: cart.getTotalPrice(),
            tax: cart.getTotalPrice() * 0.07,
            serviceCharge: cart.getTotalPrice() * 0.10,
            total: cart.getTotalPrice() * 1.17,
            paymentMethod: paymentMethod,
            status: 'paid'
        };
        
        this.bills.push(bill);
        this.saveBills();
        
        return bill;
    }
    
    /**
     * สร้างเลขที่บิล
     */
    generateBillNumber() {
        const now = new Date();
        const dateStr = now.getFullYear().toString().substr(-2) + 
                      (now.getMonth() + 1).toString().padStart(2, '0') + 
                      now.getDate().toString().padStart(2, '0');
        const timeStr = now.getHours().toString().padStart(2, '0') + 
                       now.getMinutes().toString().padStart(2, '0');
        const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        
        return `BILL${dateStr}${timeStr}${randomNum}`;
    }
    
    /**
     * บันทึกบิลลง localStorage
     */
    saveBills() {
        try {
            localStorage.setItem('bills', JSON.stringify(this.bills));
        } catch (error) {
            console.warn('⚠️ ไม่สามารถบันทึกบิลได้:', error);
        }
    }
    
    /**
     * โหลดบิลจาก localStorage
     */
    loadBills() {
        try {
            const savedBills = localStorage.getItem('bills');
            if (savedBills) {
                this.bills = JSON.parse(savedBills);
            }
        } catch (error) {
            console.warn('⚠️ ไม่สามารถโหลดบิลได้:', error);
        }
    }
    
    /**
     * ดึงบิลทั้งหมด
     */
    getAllBills() {
        return this.bills;
    }
    
    /**
     * ดึงบิลตามหมายเลขบิล
     */
    getBillByNumber(billNumber) {
        return this.bills.find(bill => bill.billNumber === billNumber);
    }
    
    /**
     * แสดงบิลใน HTML
     */
    renderBill(bill) {
        return `
            <div class="bill-container">
                <div class="bill-header">
                    <h2>ใบเสร็จรับเงิน</h2>
                    <div class="bill-number">เลขที่: ${bill.billNumber}</div>
                    <div class="bill-date">วันที่: ${new Date(bill.date).toLocaleString('th-TH')}</div>
                </div>
                
                <div class="bill-shop">
                    <h3>${bill.shop}</h3>
                </div>
                
                <div class="bill-items">
                    <table>
                        <thead>
                            <tr>
                                <th>ลำดับ</th>
                                <th>รายการ</th>
                                <th>จำนวน</th>
                                <th>ราคา/หน่วย</th>
                                <th>รวม</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bill.items.map((item, index) => `
                                <tr>
                                    <td>${index + 1}</td>
                                    <td>${item.name}</td>
                                    <td>${item.quantity}</td>
                                    <td>${item.price.toFixed(2)}</td>
                                    <td>${(item.price * item.quantity).toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="bill-summary">
                    <div class="summary-row">
                        <span>ยอดรวม:</span>
                        <span>${bill.subtotal.toFixed(2)} บาท</span>
                    </div>
                    <div class="summary-row">
                        <span>ภาษี 7%:</span>
                        <span>${bill.tax.toFixed(2)} บาท</span>
                    </div>
                    <div class="summary-row">
                        <span>ค่าบริการ 10%:</span>
                        <span>${bill.serviceCharge.toFixed(2)} บาท</span>
                    </div>
                    <div class="summary-row total">
                        <span>รวมทั้งสิ้น:</span>
                        <span>${bill.total.toFixed(2)} บาท</span>
                    </div>
                    <div class="summary-row">
                        <span>ช่องทางการชำระเงิน:</span>
                        <span>${bill.paymentMethod === 'cash' ? 'เงินสด' : 'PromptPay'}</span>
                    </div>
                </div>
                
                <div class="bill-footer">
                    <p>ขอบคุณที่ใช้บริการ</p>
                    <p>สอบถามข้อมูลเพิ่มเติม โทร: 054-123456</p>
                </div>
            </div>
        `;
    }
    
    /**
     * พิมพ์บิล
     */
    printBill(billNumber) {
        const bill = this.getBillByNumber(billNumber);
        if (!bill) return;
        
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
                <head>
                    <title>บิล ${bill.billNumber}</title>
                    <style>
                        body { font-family: 'Sarabun', sans-serif; padding: 20px; }
                        .bill-container { max-width: 800px; margin: 0 auto; }
                        .bill-header { text-align: center; margin-bottom: 20px; }
                        .bill-items table { width: 100%; border-collapse: collapse; }
                        .bill-items th, .bill-items td { 
                            border: 1px solid #ddd; 
                            padding: 8px; 
                            text-align: center; 
                        }
                        .bill-summary { 
                            margin-top: 20px; 
                            border-top: 2px solid #333;
                            padding-top: 10px;
                        }
                        .summary-row { display: flex; justify-content: space-between; margin: 5px 0; }
                        .total { font-weight: bold; font-size: 1.2em; }
                        .bill-footer { 
                            margin-top: 30px; 
                            text-align: center; 
                            color: #666; 
                        }
                        @media print {
                            .no-print { display: none; }
                            button { display: none; }
                        }
                    </style>
                </head>
                <body>
                    ${this.renderBill(bill)}
                    <div class="no-print" style="text-align: center; margin-top: 20px;">
                        <button onclick="window.print()">พิมพ์บิล</button>
                        <button onclick="window.close()">ปิด</button>
                    </div>
                </body>
            </html>
        `);
        printWindow.document.close();
    }
}

export default BillModule;