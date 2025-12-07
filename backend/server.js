
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer'); 
const { PDFDocument, rgb } = require('pdf-lib');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

const mongoUri = process.env.MONGO_URI;

mongoose.connect(mongoUri)
.then(() => console.log("✅ MongoDB Cloud Connected Successfully"))
.catch(err => console.log("❌ MongoDB Connection Error:", err));

const AuditSchema = new mongoose.Schema({
    originalHash: String,
    signedHash: String,
    timestamp: { type: Date, default: Date.now }
});
const Audit = mongoose.model('Audit', AuditSchema);

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

const calculateHash = (buffer) => {
    return crypto.createHash('sha256').update(buffer).digest('hex');
};

app.post('/sign-pdf', upload.fields([{ name: 'pdf' }, { name: 'signature' }]), async (req, res) => {
    try {
        const pdfBuffer = req.files['pdf'][0].buffer;
        const signatureBuffer = req.files['signature'][0].buffer;
        
        const { xRatio, yRatio, widthRatio } = req.body; 
        

        const originalHash = calculateHash(pdfBuffer);

        const pdfDoc = await PDFDocument.load(pdfBuffer);
        const pages = pdfDoc.getPages();
        const firstPage = pages[0];

        const { width: pageWidth, height: pageHeight } = firstPage.getSize();

        const signatureImage = await pdfDoc.embedPng(signatureBuffer); 
        const sigDims = signatureImage.scale(1);

       
        const pdfX = parseFloat(xRatio) * pageWidth;
        
        const pdfY = pageHeight - (parseFloat(yRatio) * pageHeight);

     
        const boxWidth = parseFloat(widthRatio) * pageWidth;
        const scaleFactor = boxWidth / sigDims.width;
        
     
        firstPage.drawImage(signatureImage, {
            x: pdfX,
            y: pdfY - (sigDims.height * scaleFactor), 
            width: sigDims.width * scaleFactor,
            height: sigDims.height * scaleFactor,
        });

        const signedPdfBytes = await pdfDoc.save();
        const signedHash = calculateHash(Buffer.from(signedPdfBytes));

       
        await Audit.create({ originalHash, signedHash });

      
        res.setHeader('Content-Type', 'application/pdf');
        res.send(Buffer.from(signedPdfBytes));

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error processing PDF' });
    }
});

app.listen(5000, () => console.log('Server running on port 5000'));