import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ReportCategoryResponse, ReportPersonResponse } from '../types';
import {
  formatDateID,
  formatRupiah,
  getStatusLabel,
  sanitizeFileName,
  todayISO,
} from './format';

export function exportCategoryReportExcel(report: ReportCategoryResponse): void {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    ['LAPORAN KATEGORI IURAN'],
    ['Organisasi / Grup', report.organizationName],
    ['Nama Kategori', report.category.name],
    ['Deskripsi', report.category.description || '-'],
    ['Periode', `${formatDateID(report.category.startDate)} - ${report.category.endDate ? formatDateID(report.category.endDate) : 'Berjalan'}`],
    ['Status Kategori', report.category.status === 'active' ? 'Aktif' : 'Tidak Aktif'],
    ['Tanggal Cetak', formatDateID(todayISO())],
    [],
    ['RINGKASAN KEUANGAN'],
    ['Total Target', report.category.totalTarget],
    ['Total Terkumpul', report.category.totalCollected],
    ['Total Kekurangan', report.category.totalRemaining],
    ['Kelebihan Pembayaran', report.category.totalOverpayment],
    ['Persentase Terkumpul', `${report.category.progress}%`],
    ['Jumlah Peserta', report.category.participantCount],
    ['Peserta Lunas', report.category.paidCount],
    ['Peserta Belum Lunas', report.category.partialCount],
    ['Peserta Belum Bayar', report.category.unpaidCount],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  const allParticipants = [
    ...report.paidParticipants,
    ...report.partialParticipants,
    ...report.unpaidParticipants,
  ];
  const participantSheetData = allParticipants.map((p, idx) => ({
    No: idx + 1,
    Nama: p.name,
    'No. HP': p.phone || '-',
    Target: p.targetAmount,
    'Sudah Dibayar': p.totalPaid,
    Sisa: p.remaining,
    'Kelebihan Bayar': p.overpayment,
    'Progress (%)': p.progress,
    Status: getStatusLabel(p.status),
  }));
  const wsParticipants = XLSX.utils.json_to_sheet(participantSheetData);
  XLSX.utils.book_append_sheet(wb, wsParticipants, 'Daftar Peserta');

  const paymentSheetData = report.payments.map((pay, idx) => ({
    No: idx + 1,
    Tanggal: pay.paymentDate,
    Peserta: pay.personName,
    Nominal: pay.amount,
    Metode: pay.paymentMethod,
    'Kelebihan Bayar': pay.isOverpayment ? 'Ya' : 'Tidak',
    Keterangan: pay.description || '-',
  }));
  const wsPayments = XLSX.utils.json_to_sheet(paymentSheetData);
  XLSX.utils.book_append_sheet(wb, wsPayments, 'Riwayat Pemasukan');

  const fileName = `laporan_kategori_${sanitizeFileName(report.category.name)}_${todayISO()}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

export function exportPersonReportExcel(report: ReportPersonResponse): void {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    ['LAPORAN PEMBAYARAN PESERTA'],
    ['Organisasi / Grup', report.organizationName],
    ['Nama Peserta', report.person.name],
    ['No. HP', report.person.phone || '-'],
    ['Catatan', report.person.notes || '-'],
    ['Tanggal Cetak', formatDateID(todayISO())],
    [],
    ['RINGKASAN TOTAL'],
    ['Total Target', report.totals.totalTarget],
    ['Total Dibayar', report.totals.totalPaid],
    ['Total Kekurangan', report.totals.remaining],
    ['Kelebihan Pembayaran', report.totals.overpayment],
    ['Progress Keseluruhan', `${report.totals.progress}%`],
    ['Status', getStatusLabel(report.totals.status)],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  const categoryRows = report.categories.map((c, idx) => ({
    No: idx + 1,
    Kategori: c.categoryName,
    Target: c.targetAmount,
    'Sudah Dibayar': c.totalPaid,
    Sisa: c.remaining,
    'Kelebihan Bayar': c.overpayment,
    'Progress (%)': c.progress,
    Status: getStatusLabel(c.status),
  }));
  const wsCategories = XLSX.utils.json_to_sheet(categoryRows);
  XLSX.utils.book_append_sheet(wb, wsCategories, 'Per Kategori');

  const paymentRows = report.payments.map((pay, idx) => ({
    No: idx + 1,
    Tanggal: pay.paymentDate,
    Kategori: pay.categoryName,
    Nominal: pay.amount,
    Metode: pay.paymentMethod,
    'Kelebihan Bayar': pay.isOverpayment ? 'Ya' : 'Tidak',
    Keterangan: pay.description || '-',
  }));
  const wsPayments = XLSX.utils.json_to_sheet(paymentRows);
  XLSX.utils.book_append_sheet(wb, wsPayments, 'Riwayat Pembayaran');

  const fileName = `laporan_peserta_${sanitizeFileName(report.person.name)}_${todayISO()}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

export function exportCategoryReportPDF(report: ReportCategoryResponse): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFontSize(16);
  doc.text(`Laporan Kategori: ${report.category.name}`, 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(
    `${report.organizationName} · Dicetak ${formatDateID(todayISO())}`,
    14,
    24,
  );
  doc.setTextColor(20);

  autoTable(doc, {
    startY: 30,
    head: [['Ringkasan Keuangan', 'Nilai']],
    body: [
      ['Total Target', formatRupiah(report.category.totalTarget)],
      ['Total Terkumpul', formatRupiah(report.category.totalCollected)],
      ['Total Kekurangan', formatRupiah(report.category.totalRemaining)],
      ['Kelebihan Pembayaran', formatRupiah(report.category.totalOverpayment)],
      ['Persentase Terkumpul', `${report.category.progress}%`],
      [
        'Peserta (Lunas / Belum Lunas / Belum Bayar)',
        `${report.category.paidCount} / ${report.category.partialCount} / ${report.category.unpaidCount}`,
      ],
    ],
    headStyles: { fillColor: [17, 22, 18], textColor: [244, 247, 244] },
  });

  const allParticipants = [
    ...report.paidParticipants,
    ...report.partialParticipants,
    ...report.unpaidParticipants,
  ];

  const afterSummary = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 85;
  doc.setFontSize(12);
  doc.text('Daftar Peserta', 14, afterSummary + 10);

  autoTable(doc, {
    startY: afterSummary + 14,
    head: [['Nama', 'Target', 'Dibayar', 'Sisa', 'Progress', 'Status']],
    body: allParticipants.map((p) => [
      p.name,
      formatRupiah(p.targetAmount),
      formatRupiah(p.totalPaid),
      formatRupiah(p.remaining),
      `${p.progress}%`,
      getStatusLabel(p.status),
    ]),
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [17, 22, 18], textColor: [244, 247, 244] },
  });

  if (report.payments.length > 0) {
    const afterParticipants = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
    doc.setFontSize(12);
    doc.text('Riwayat Pemasukan', 14, afterParticipants + 10);

    autoTable(doc, {
      startY: afterParticipants + 14,
      head: [['Tanggal', 'Peserta', 'Nominal', 'Metode', 'Keterangan']],
      body: report.payments.map((pay) => [
        formatDateID(pay.paymentDate),
        pay.personName,
        formatRupiah(pay.amount),
        pay.paymentMethod,
        pay.description || (pay.isOverpayment ? 'Kelebihan bayar' : '-'),
      ]),
      styles: { fontSize: 8.5 },
      headStyles: { fillColor: [17, 22, 18], textColor: [244, 247, 244] },
    });
  }

  doc.save(`laporan_kategori_${sanitizeFileName(report.category.name)}_${todayISO()}.pdf`);
}

export function exportPersonReportPDF(report: ReportPersonResponse): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFontSize(16);
  doc.text(`Laporan Peserta: ${report.person.name}`, 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(
    `${report.organizationName}${report.person.phone ? ` · ${report.person.phone}` : ''} · Dicetak ${formatDateID(todayISO())}`,
    14,
    24,
  );
  doc.setTextColor(20);

  autoTable(doc, {
    startY: 30,
    head: [['Ringkasan Total', 'Nilai']],
    body: [
      ['Total Target', formatRupiah(report.totals.totalTarget)],
      ['Total Dibayar', formatRupiah(report.totals.totalPaid)],
      ['Total Kekurangan', formatRupiah(report.totals.remaining)],
      ['Kelebihan Pembayaran', formatRupiah(report.totals.overpayment)],
      ['Progress', `${report.totals.progress}%`],
      ['Status', getStatusLabel(report.totals.status)],
    ],
    headStyles: { fillColor: [17, 22, 18], textColor: [244, 247, 244] },
  });

  const afterSummary = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 85;
  doc.setFontSize(12);
  doc.text('Rincian per Kategori', 14, afterSummary + 10);

  autoTable(doc, {
    startY: afterSummary + 14,
    head: [['Kategori', 'Target', 'Dibayar', 'Sisa', 'Progress', 'Status']],
    body: report.categories.map((c) => [
      c.categoryName,
      formatRupiah(c.targetAmount),
      formatRupiah(c.totalPaid),
      formatRupiah(c.remaining),
      `${c.progress}%`,
      getStatusLabel(c.status),
    ]),
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [17, 22, 18], textColor: [244, 247, 244] },
  });

  if (report.payments.length > 0) {
    const afterCategories = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
    doc.setFontSize(12);
    doc.text('Riwayat Pembayaran', 14, afterCategories + 10);

    autoTable(doc, {
      startY: afterCategories + 14,
      head: [['Tanggal', 'Kategori', 'Nominal', 'Metode', 'Keterangan']],
      body: report.payments.map((pay) => [
        formatDateID(pay.paymentDate),
        pay.categoryName,
        formatRupiah(pay.amount),
        pay.paymentMethod,
        pay.description || (pay.isOverpayment ? 'Kelebihan bayar' : '-'),
      ]),
      styles: { fontSize: 8.5 },
      headStyles: { fillColor: [17, 22, 18], textColor: [244, 247, 244] },
    });
  }

  doc.save(`laporan_peserta_${sanitizeFileName(report.person.name)}_${todayISO()}.pdf`);
}
