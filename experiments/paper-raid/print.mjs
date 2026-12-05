import {PDFDocument,StandardFonts,grayscale,PageSizes} from 'pdf-lib';

const ink=grayscale(0),gray=grayscale(.46);
export async function printDeck(codes){
  const pdf=await PDFDocument.create(),page=pdf.addPage(PageSizes.Letter);
  pdf.setTitle('Paper RAID | Five-card archive');
  const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const normal=await pdf.embedFont(StandardFonts.Helvetica);
  const label=(text,x,y,size=10,heavy=false)=>page.drawText(text,{x,y,size,font:heavy?bold:normal,color:ink});
  const box=(x,y)=>page.drawRectangle({x,y,width:246,height:210,borderWidth:.7,borderColor:gray});
  label('PAPER RAID   /   FIVE-CARD ARCHIVE',43,757,21,true);
  label('Cut on the borders. Store cards apart. Any three restore the same 64 x 64 picture.',43,739,10);
  codes.forEach((qr,i)=>{
    const x=43+280*(i%2),y=70+221*(2-Math.floor(i/2));
    box(x,y);
    label('CARD '+(i+1)+' / 5   -   '+(i<3?'DATA':'PARITY'),x+12,y+190,12,true);
    label('Paper RAID / Offline picture fragment',x+12,y+11,8);
    const modules=qr.getModuleCount(), step=154/modules, left=x+46,top=y+179;
    // Draw black runs directly as vector geometry. No sampled PNG enters the PDF.
    for(let row=0;row<modules;row++){
      for(let col=0;col<modules;){
        if(!qr.isDark(row,col)){col++;continue;}
        const start=col;
        while(col<modules&&qr.isDark(row,col))col++;
        page.drawRectangle({x:left+start*step,y:top-(row+1)*step,width:(col-start)*step,height:step,color:ink});
      }
    }
  });
  box(323,70);
  label('PRINT CHECK',339,257,12,true);
  label('1. Select US Letter and Actual size / 100%.',339,232);
  label('2. Measure the line below; it should be 1 inch.',339,212);
  label('3. Open the upright sheet or individual cards.',339,192);
  label('Keep every QR code and its blank border.',339,176,9);
  label('This protects against loss, not reading or copying.',339,149,9);
  page.drawRectangle({x:350,y:114,width:72,height:2,color:ink});
  label('1 inch / 25.4 mm',350,99,9);
  label('BRICK//YARD  /  PAPER RAID  /  US LETTER',43,48,8);
  return pdf.save();
}
