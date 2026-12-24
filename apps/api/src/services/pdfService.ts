import PDFDocument from 'pdfkit';
import { formatINR, formatISTDate } from '@yatra-mitra/shared';
import type { IBooking, IBookingPassenger, IItinerary, ITrip } from '../models/index.js';

function streamDocToBuffer(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk as Buffer));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    build(doc);
    doc.end();
  });
}

export async function generateBookingInvoicePdf(
  booking: IBooking,
  passengers: IBookingPassenger[]
): Promise<Buffer> {
  return streamDocToBuffer((doc) => {
    // Header brand strip
    doc.rect(0, 0, doc.page.width, 96).fill('#123B2A');
    doc.fillColor('#FFFFFF').fontSize(22).font('Helvetica-Bold').text('YATRA MITRA', 48, 30);
    doc.fillColor('#F8F2E8').fontSize(10).font('Helvetica').text('Your Journey. Your Budget. Your Way.', 48, 58);
    doc.fillColor('#D99B39').fontSize(11).font('Helvetica-Bold').text('BOOKING INVOICE / SUMMARY', 340, 38, {
      align: 'right',
      width: 205,
    });

    doc.moveDown(4);
    doc.fillColor('#20251F');

    if (booking.itemSnapshot.isDemoInventory) {
      doc
        .rect(48, 114, 499, 32)
        .fillAndStroke('#F8F2E8', '#D99B39');
      doc
        .fillColor('#123B2A')
        .fontSize(9)
        .font('Helvetica-Bold')
        .text(
          'DEMO MODE NOTICE: This document reflects demo inventory / test payment flow and is NOT a live carrier or IRCTC ticket.',
          58,
          126,
          { width: 479 }
        );
    }

    const topY = booking.itemSnapshot.isDemoInventory ? 166 : 124;
    doc.fillColor('#20251F').fontSize(12).font('Helvetica-Bold').text(`Reference: ${booking.bookingReference}`, 48, topY);
    doc.fontSize(10).font('Helvetica');
    doc.text(`Category: ${booking.bookingType.toUpperCase()}`, 48, topY + 20);
    doc.text(`Status: ${booking.status.replace(/_/g, ' ').toUpperCase()}`, 48, topY + 36);
    doc.text(`Payment Status: ${booking.paymentStatus.replace(/_/g, ' ').toUpperCase()}`, 48, topY + 52);

    doc.text(`Booked On: ${formatISTDate(booking.createdAt)}`, 340, topY, { align: 'right', width: 205 });
    doc.text(`Travel Date: ${booking.travelDate}`, 340, topY + 20, { align: 'right', width: 205 });
    if (booking.returnDate) {
      doc.text(`Return Date: ${booking.returnDate}`, 340, topY + 36, { align: 'right', width: 205 });
    }
    doc.text(`Contact: ${booking.contactEmail}`, 340, topY + 52, { align: 'right', width: 205 });

    // Divider
    const itemY = topY + 84;
    doc.moveTo(48, itemY).lineTo(547, itemY).strokeColor('#E5E8E1').stroke();

    doc.fontSize(12).font('Helvetica-Bold').fillColor('#123B2A').text('Selected Service', 48, itemY + 14);
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#20251F').text(booking.itemSnapshot.title, 48, itemY + 34);
    if (booking.itemSnapshot.subtitle) {
      doc.fontSize(10).font('Helvetica').text(booking.itemSnapshot.subtitle, 48, itemY + 50);
    }
    if (booking.seatNumbers?.length) {
      doc.fontSize(10).text(`Seats: ${booking.seatNumbers.join(', ')}`, 48, itemY + 66);
    }
    if (booking.boardingPoint) {
      doc.fontSize(10).text(`Boarding: ${booking.boardingPoint}`, 48, itemY + 82);
    }

    // Passengers
    let pY = itemY + 114;
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#123B2A').text('Traveller Details', 48, pY);
    pY += 22;
    doc.fontSize(10).font('Helvetica').fillColor('#20251F');
    passengers.forEach((p, idx) => {
      doc.text(
        `${idx + 1}. ${p.fullName} — Age ${p.age}, ${p.gender}${p.seatNumber ? ` (Seat ${p.seatNumber})` : ''}`,
        48,
        pY
      );
      pY += 16;
    });

    // Price summary box
    const priceY = Math.max(pY + 24, 420);
    doc.rect(310, priceY, 237, 118).fillAndStroke('#F5F6F2', '#E5E8E1');
    doc.fillColor('#123B2A').fontSize(11).font('Helvetica-Bold').text('Fare Summary (INR)', 326, priceY + 14);
    doc.fillColor('#20251F').fontSize(10).font('Helvetica');
    doc.text('Base Fare:', 326, priceY + 38);
    doc.text(formatINR(booking.pricing.baseAmountPaise), 426, priceY + 38, { align: 'right', width: 105 });
    doc.text('Taxes & Fees:', 326, priceY + 56);
    doc.text(formatINR(booking.pricing.taxesAndFeesPaise), 426, priceY + 56, { align: 'right', width: 105 });
    doc.text('Discount:', 326, priceY + 74);
    doc.text(`- ${formatINR(booking.pricing.discountPaise)}`, 426, priceY + 74, { align: 'right', width: 105 });
    doc.moveTo(326, priceY + 92).lineTo(531, priceY + 92).strokeColor('#D99B39').stroke();
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#123B2A');
    doc.text('Total Paid:', 326, priceY + 98);
    doc.text(formatINR(booking.pricing.totalAmountPaise), 426, priceY + 98, { align: 'right', width: 105 });

    // Footer
    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor('#5E665C')
      .text(
        'Generated by Yatra Mitra · Currency: INR · Timezone: Asia/Kolkata · Support: support@yatramitra.in',
        48,
        770,
        { align: 'center', width: 499 }
      );
  });
}

export async function generateTripItineraryPdf(trip: ITrip, itinerary: IItinerary): Promise<Buffer> {
  return streamDocToBuffer((doc) => {
    doc.rect(0, 0, doc.page.width, 92).fill('#123B2A');
    doc.fillColor('#FFFFFF').fontSize(20).font('Helvetica-Bold').text('YATRA MITRA — TRIP PLAN', 48, 28);
    doc.fillColor('#F8F2E8').fontSize(11).font('Helvetica').text(trip.title, 48, 56);

    doc.fillColor('#20251F').fontSize(10).font('Helvetica');
    doc.text(`Route: ${trip.startingCity} -> ${trip.destination}`, 48, 112);
    doc.text(`Duration: ${trip.days} Day(s) · Travellers: ${trip.travellers} · Style: ${trip.travelStyle}`, 48, 128);
    doc.text(`Start Date: ${trip.startDate} · Food Preference: ${trip.foodPreference.replace(/_/g, ' ')}`, 48, 144);
    doc.text(`Planner Engine: ${trip.providerUsed === 'fallback' ? 'Rule-Based Smart Engine' : trip.providerUsed.toUpperCase()}`, 48, 160);

    // Budget box
    doc.rect(48, 182, 499, 98).fillAndStroke('#F8F2E8', '#E5E8E1');
    doc.fillColor('#123B2A').fontSize(11).font('Helvetica-Bold').text('Budget Allocation', 62, 194);
    doc.fillColor('#20251F').fontSize(9.5).font('Helvetica');
    const b = trip.budgetAllocation;
    doc.text(`Transport: ${formatINR(b.transportPaise)}`, 62, 214);
    doc.text(`Accommodation: ${formatINR(b.accommodationPaise)}`, 220, 214);
    doc.text(`Food: ${formatINR(b.foodPaise)}`, 390, 214);
    doc.text(`Activities: ${formatINR(b.activitiesPaise)}`, 62, 232);
    doc.text(`Local Travel: ${formatINR(b.localTransportPaise)}`, 220, 232);
    doc.text(`Emergency Buffer: ${formatINR(b.emergencyBufferPaise)}`, 390, 232);
    doc.font('Helvetica-Bold').text(`Feasibility: ${trip.feasibility.status.toUpperCase()} — ${trip.feasibility.message}`, 62, 252, {
      width: 472,
    });

    let y = 298;
    for (const day of itinerary.days) {
      if (y > 680) {
        doc.addPage();
        y = 48;
      }
      doc.rect(48, y, 499, 24).fill('#123B2A');
      doc.fillColor('#FFFFFF').fontSize(10).font('Helvetica-Bold').text(`DAY ${day.dayNumber}: ${day.title}`, 58, y + 7);
      y += 32;
      doc.fillColor('#20251F').fontSize(9.5).font('Helvetica');
      doc.text(`Morning: ${day.morning}`, 56, y, { width: 484 });
      y = doc.y + 4;
      doc.text(`Afternoon: ${day.afternoon}`, 56, y, { width: 484 });
      y = doc.y + 4;
      doc.text(`Evening: ${day.evening}`, 56, y, { width: 484 });
      y = doc.y + 4;
      doc.fillColor('#4F594E').text(`Stay: ${day.stayNote} | Food: ${day.foodNote} | Est. Daily Cost: ${formatINR(day.estimatedCostPaise)}`, 56, y, {
        width: 484,
      });
      y = doc.y + 16;
    }

    doc.fontSize(8).fillColor('#5E665C').text('Estimates are illustrative planning figures in INR — verify live prices before booking.', 48, 770, {
      align: 'center',
      width: 499,
    });
  });
}
