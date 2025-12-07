import React, { useState, useRef } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import Draggable from 'react-draggable';
import axios from 'axios';
import './App.css';

pdfjs.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.mjs`;

function App() {
  const [pdfFile, setPdfFile] = useState(null);
  const [signatureFile, setSignatureFile] = useState(null);
  const [numPages, setNumPages] = useState(null);
  
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [boxSize, setBoxSize] = useState({ width: 200, height: 100 }); 
  
  const pdfContainerRef = useRef(null);

  const onFileChange = (e) => {
    setPdfFile(e.target.files[0]);
  };

  const onSignatureChange = (e) => {
    setSignatureFile(e.target.files[0]);
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
  };

  const handleSave = async () => {
    if (!pdfFile || !signatureFile || !pdfContainerRef.current) {
        alert("Please upload both a PDF and a Signature image.");
        return;
    }

    const dragBox = document.querySelector('.drag-box');
    
    if (!dragBox) {
        alert("Could not find the signature box.");
        return;
    }

    const boxRect = dragBox.getBoundingClientRect();
    const containerRect = pdfContainerRef.current.getBoundingClientRect();

    const relativeX = boxRect.left - containerRect.left;
    const relativeY = boxRect.top - containerRect.top;

    const xRatio = relativeX / containerRect.width;
    const yRatio = relativeY / containerRect.height;
    const widthRatio = boxRect.width / containerRect.width;

    console.log("Sending Position:", { xRatio, yRatio, widthRatio }); 

    const formData = new FormData();
    formData.append('pdf', pdfFile);
    formData.append('signature', signatureFile);
    formData.append('xRatio', xRatio);
    formData.append('yRatio', yRatio);
    formData.append('widthRatio', widthRatio);

    try {
      const response = await axios.post('http://localhost:5000/sign-pdf', formData, {
        responseType: 'blob' 
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'signed_document.pdf');
      document.body.appendChild(link);
      link.click();
      alert("Success! PDF Signed and Downloaded.");
    } catch (error) {
      console.error("Error signing pdf", error);
      alert("Failed to sign PDF. Check console/server logs.");
    }
  };

  const handleStop = (e, data) => {
    setPosition({ x: data.x, y: data.y });
  };

  return (
    <div className="App">
      <header className="app-header">
        <h1>BoloForms Signature Tool</h1>
      </header>
      
      <div className="controls">
        <div className="upload-group">
            <label>1. Upload PDF:</label>
            <input type="file" accept="application/pdf" onChange={onFileChange} />
        </div>

        <div className="upload-group">
            <label>2. Upload Signature (PNG):</label>
            <input type="file" accept="image/png" onChange={onSignatureChange} />
        </div>
      </div>

      {pdfFile && (
        <div className="workspace">
            <h3>Drag the red box to where you want the signature:</h3>
            <div 
            className="pdf-container" 
            ref={pdfContainerRef}
            >
            {/* The PDF Viewer */}
            <Document file={pdfFile} onLoadSuccess={onDocumentLoadSuccess}>
                <Page pageNumber={1} renderTextLayer={false} renderAnnotationLayer={false} />
            </Document>

            {/* The Draggable Box */}
            <Draggable
                bounds="parent"
                onStop={handleStop}
                defaultPosition={{x: 0, y: 0}}
            >
                <div className="drag-box" style={{ width: boxSize.width, height: boxSize.height }}>
                    <span>Signature Area</span>
                </div>
            </Draggable>
            </div>
        </div>
      )}

      <div className="footer">
        <button className="sign-btn" onClick={handleSave}>
          3. Sign & Download PDF
        </button>
      </div>
    </div>
  );
}

export default App;