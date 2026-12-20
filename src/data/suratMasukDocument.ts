import type { SvgDocument, SvgNode } from '../types/svg';

export const REFERENCE_SCREENSHOT_URL = '/assets/aistudio/482_surat_masuk_c46c740b.png';

interface MailRowData {
  no: string;
  inputDate: string;
  mailDate: string;
  mailNo: string;
  subjectLines: string[];
  sender: string;
  creator: string;
}

const MAIL_ROWS: MailRowData[] = [
  {
    no: '1',
    inputDate: 'Selasa, 29/09/2026, 14:52 WIB',
    mailDate: 'Senin, 21/09/2026',
    mailNo: '3167',
    subjectLines: ['SURAT IZIN KEGIATAN "CUSTOMER DAY 2026"'],
    sender: 'HERI SUNOT...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '2',
    inputDate: 'Selasa, 29/09/2026, 14:52 WIB',
    mailDate: 'Selasa, 22/09/2026',
    mailNo: '3176',
    subjectLines: ['pelimpahan laporan pengaduan'],
    sender: 'PARJO, S.H...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '3',
    inputDate: 'Selasa, 29/09/2026, 14:52 WIB',
    mailDate: 'Rabu, 23/09/2026',
    mailNo: '3207',
    subjectLines: ['Rekomendasi kegiatan AHY RUN 2026 Semarang'],
    sender: 'YUDHA SETY...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '4',
    inputDate: 'Selasa, 29/09/2026, 14:51 WIB',
    mailDate: 'Rabu, 23/09/2026',
    mailNo: '3199',
    subjectLines: ['REKOMENDASI KEGIATAN PERINGATAN HUT KE-21', 'HIMPAUDI TAHUN 2026'],
    sender: 'HERI SUNOT...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '5',
    inputDate: 'Selasa, 29/09/2026, 14:50 WIB',
    mailDate: 'Kamis, 24/09/2026',
    mailNo: '266',
    subjectLines: [
      'pendataan tempat keramaian umum dan kegiatan',
      'masyarakat di wilayah Hukum Polrestabes Semarang',
    ],
    sender: 'ADHITYA WI...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '6',
    inputDate: 'Selasa, 29/09/2026, 14:50 WIB',
    mailDate: 'Jumat, 25/09/2026',
    mailNo: '196',
    subjectLines: ['ST BINROHTAL BERSAMA GUS BAHA'],
    sender: 'YUSUF SAGE...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '7',
    inputDate: 'Selasa, 29/09/2026, 14:50 WIB',
    mailDate: 'Jumat, 25/09/2026',
    mailNo: '270',
    subjectLines: [
      'jukrah penerbitan Surat Rekomendasi pertandingan',
      'sepakbola yang tidak mengantongi rekomendasi',
      'resmi',
    ],
    sender: 'ADHITYA WI...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '8',
    inputDate: 'Selasa, 29/09/2026, 14:49 WIB',
    mailDate: 'Senin, 28/09/2026',
    mailNo: '198',
    subjectLines: ['ANEV ANGGARAN TW.3 TA. 2026'],
    sender: 'PUJI RAHAY...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '9',
    inputDate: 'Rabu, 23/09/2026, 15:27 WIB',
    mailDate: 'Selasa, 22/09/2026',
    mailNo: '3184',
    subjectLines: ['Izin keramaian LUX SPA bulan September 2026'],
    sender: 'YUDHA SETY...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
  {
    no: '10',
    inputDate: 'Selasa, 22/09/2026, 15:21 WIB',
    mailDate: 'Kamis, 22/01/2026',
    mailNo: '250',
    subjectLines: [
      'antisipasi terjadinya kecelakaan lalu lintas yang',
      'melibatkan anggota Polri',
    ],
    sender: 'ADMIN SIPR...',
    creator: 'ADMIN KAPOLSEK SEMARANG SELATAN POLRESTABES SEMARANG POLDA JATE',
  },
];

function rect(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  extra: Record<string, string> = {}
): SvgNode {
  return {
    id,
    tag: 'rect',
    name,
    visible: true,
    locked: false,
    attrs: {
      x: String(x),
      y: String(y),
      width: String(width),
      height: String(height),
      fill,
      ...extra,
    },
  };
}

function line(
  id: string,
  name: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: string,
  strokeWidth = 1,
  extra: Record<string, string> = {}
): SvgNode {
  return {
    id,
    tag: 'line',
    name,
    visible: true,
    locked: false,
    attrs: {
      x1: String(x1),
      y1: String(y1),
      x2: String(x2),
      y2: String(y2),
      stroke,
      'stroke-width': String(strokeWidth),
      ...extra,
    },
  };
}

function text(
  id: string,
  name: string,
  x: number,
  y: number,
  content: string,
  fill: string,
  fontSize: number,
  fontWeight = '400',
  extra: Record<string, string> = {}
): SvgNode {
  return {
    id,
    tag: 'text',
    name,
    visible: true,
    locked: false,
    attrs: {
      x: String(x),
      y: String(y),
      fill,
      'font-size': String(fontSize),
      'font-weight': fontWeight,
      'font-family': 'Plus Jakarta Sans, Arial, sans-serif',
      ...extra,
    },
    text: content,
  };
}

function circle(
  id: string,
  name: string,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  extra: Record<string, string> = {}
): SvgNode {
  return {
    id,
    tag: 'circle',
    name,
    visible: true,
    locked: false,
    attrs: {
      cx: String(cx),
      cy: String(cy),
      r: String(r),
      fill,
      ...extra,
    },
  };
}

function path(
  id: string,
  name: string,
  d: string,
  fill: string,
  extra: Record<string, string> = {}
): SvgNode {
  return {
    id,
    tag: 'path',
    name,
    visible: true,
    locked: false,
    attrs: { d, fill, ...extra },
  };
}

function buildRowsGroup(): SvgNode {
  const rowTops = [226, 279, 333, 386, 444, 502, 555, 623, 676, 729];
  const rowHeights = [53, 54, 53, 58, 58, 53, 68, 53, 53, 56];

  const rowGroups: SvgNode[] = MAIL_ROWS.map((row, idx) => {
    const y = rowTops[idx];
    const h = rowHeights[idx];
    const midY = Math.round(y + h / 2) + 3;
    const isMulti = row.subjectLines.length > 1;
    const subjectStartY =
      row.subjectLines.length === 1
        ? midY
        : row.subjectLines.length === 2
          ? midY - 7
          : midY - 15;

    const children: SvgNode[] = [
      rect(`row-${row.no}-bg`, `Row ${row.no} Surface`, 70, y, 1312, h, '#2c3137', {
        opacity: '0.01',
      }),
      text(`row-${row.no}-no`, `No. ${row.no}`, 81, midY, row.no, '#f1f3f5', 10.5, '700'),
      text(`row-${row.no}-input`, `Tanggal Input`, 109, midY, row.inputDate, '#e4e8ec', 10.5, '400'),
      text(`row-${row.no}-date`, `Tanggal Surat`, 281, midY, row.mailDate, '#e4e8ec', 10.5, '400'),
      text(`row-${row.no}-code`, `No. Surat ${row.mailNo}`, 394, midY, row.mailNo, '#e4e8ec', 10.5, '400'),
      ...row.subjectLines.map((lineText, li) =>
        text(
          `row-${row.no}-subj-${li}`,
          isMulti ? `Tentang (${li + 1})` : 'Tentang',
          492,
          subjectStartY + li * 15,
          lineText,
          '#e8ebef',
          10.5,
          '400'
        )
      ),
      text(`row-${row.no}-file-label`, 'File Label', 782, midY, 'File', '#e4e8ec', 10.5, '400'),
      circle(`row-${row.no}-eye-bg`, 'View File Button', 819, midY - 4, 12, '#4789c8'),
      path(
        `row-${row.no}-eye-icon`,
        'Eye Icon',
        `M813.5 ${midY - 4} Q819 ${midY - 9} 824.5 ${midY - 4} Q819 ${midY + 1} 813.5 ${midY - 4} Z`,
        '#e8f3ff',
        { opacity: '0.9' }
      ),
      circle(`row-${row.no}-eye-pupil`, 'Eye Pupil', 819, midY - 4, 1.8, '#4789c8'),
      text(`row-${row.no}-sender`, 'Pengirim Surat', 845, midY, row.sender, '#e4e8ec', 10.2, '400'),
      text(`row-${row.no}-creator`, 'Pembuat Surat', 942, midY, row.creator, '#e4e8ec', 9.6, '400'),
      line(`row-${row.no}-divider`, `Divider ${row.no}`, 70, y + h, 1382, y + h, '#5b636c', 1),
    ];

    return {
      id: `row-group-${row.no}`,
      tag: 'g',
      name: `Row ${row.no} — ${row.mailNo}`,
      visible: true,
      locked: false,
      expanded: false,
      attrs: {},
      children,
    };
  });

  return {
    id: 'layer-table-rows',
    tag: 'g',
    name: 'Table Rows (1–10)',
    visible: true,
    locked: false,
    expanded: false,
    attrs: {},
    children: rowGroups,
  };
}

function buildSidebarIcons(): SvgNode[] {
  const iconYs = [212, 254, 298, 340, 383, 427, 469, 513, 556];
  const labels = [
    'Menu Grid',
    'Inbox Archive',
    'Dispatch Shield',
    'Incoming Mail',
    'Folder Box',
    'Database',
    'Add Folder',
    'Document File',
    'Checklist',
  ];
  const nodes: SvgNode[] = [];

  iconYs.forEach((cy, i) => {
    nodes.push(
      rect(`sb-btn-${i}`, labels[i], 13, cy - 11, 20, 20, '#3a4047', {
        rx: '4',
        opacity: '0.45',
      })
    );
    if (i === 0) {
      for (let gx = 0; gx < 3; gx++) {
        for (let gy = 0; gy < 3; gy++) {
          nodes.push(
            rect(
              `sb-grid-${gx}-${gy}`,
              'Grid Dot',
              17 + gx * 4.5,
              cy - 7 + gy * 4.5,
              2.6,
              2.6,
              '#d4c17a',
              { rx: '0.6' }
            )
          );
        }
      }
    } else if (i === 2) {
      nodes.push(
        circle(`sb-circ-${i}`, 'Emblem Ring', 23, cy - 1, 6.5, 'none', {
          stroke: '#d4c17a',
          'stroke-width': '1.6',
        }),
        line(`sb-cross-h`, 'Cross H', 17, cy - 1, 29, cy - 1, '#d4c17a', 1.2),
        line(`sb-cross-v`, 'Cross V', 23, cy - 7, 23, cy + 5, '#d4c17a', 1.2)
      );
    } else if (i === 5) {
      nodes.push(
        {
          id: 'sb-db-top',
          tag: 'ellipse',
          name: 'Database Top',
          visible: true,
          locked: false,
          attrs: { cx: '23', cy: String(cy - 5), rx: '6', ry: '2.5', fill: '#d4c17a' },
        },
        rect('sb-db-body', 'Database Body', 17, cy - 4, 12, 8, '#d4c17a', { rx: '2' })
      );
    } else {
      nodes.push(
        rect(`sb-ico-${i}`, `${labels[i]} Glyph`, 16.5, cy - 6.5, 13, 10, '#d4c17a', {
          rx: '2',
        }),
        rect(`sb-ico-slot-${i}`, `${labels[i]} Detail`, 19.5, cy - 3.5, 7, 2.2, '#2d3339', {
          rx: '1',
        })
      );
    }
  });

  return nodes;
}

export function createSuratMasukDocument(): SvgDocument {
  return {
    title: 'Data Semua Surat Masuk — ASTINA Polri',
    width: 1520,
    height: 900,
    background: '#2a3037',
    layers: [
      {
        id: 'layer-app-backdrop',
        tag: 'g',
        name: 'App Backdrop',
        visible: true,
        locked: false,
        expanded: false,
        attrs: {},
        children: [
          rect('backdrop-main', 'Dark Slate Canvas', 0, 86, 1425, 770, '#363d44'),
          rect('backdrop-header-tint', 'Header Tint Band', 46, 86, 1379, 54, '#394148'),
          rect('backdrop-outer-margin', 'Viewport Margin Right', 1425, 86, 95, 770, '#ffffff'),
          rect('browser-scrollbar-track', 'Scrollbar Track', 1425, 86, 14, 770, '#f1f1f1'),
          rect('browser-scrollbar-thumb', 'Scrollbar Thumb', 1428, 96, 8, 224, '#8b8b8b', {
            rx: '4',
          }),
        ],
      },
      {
        id: 'layer-sidebar',
        tag: 'g',
        name: 'Left Navigation Sidebar',
        visible: true,
        locked: false,
        expanded: false,
        attrs: {},
        children: [
          rect('sidebar-bg', 'Sidebar Background', 0, 86, 46, 770, '#2c3238'),
          line('sidebar-border', 'Sidebar Divider', 46, 86, 46, 856, '#3e464e', 1),
          path(
            'sidebar-logo-shield',
            'Polri Shield Emblem',
            'M23 103 L33 108 L31 124 L23 130 L15 124 L13 108 Z',
            '#c9a23f',
            { stroke: '#6d5418', 'stroke-width': '1' }
          ),
          path(
            'sidebar-logo-inner',
            'Shield Inner Crest',
            'M23 107 L29.5 110.5 L28 121.5 L23 125.5 L18 121.5 L16.5 110.5 Z',
            '#2e230d'
          ),
          circle('sidebar-logo-star', 'Shield Star', 23, 116, 2.5, '#e8cb68'),
          rect('sidebar-toggle-btn', 'Collapse Toggle Button', 9, 165, 28, 29, '#e7d56a', {
            rx: '5',
          }),
          path(
            'sidebar-toggle-arrow',
            'Toggle Chevron',
            'M20.5 174 L26 179.5 L20.5 185',
            'none',
            { stroke: '#2c3238', 'stroke-width': '2', 'stroke-linecap': 'round' }
          ),
          ...buildSidebarIcons(),
        ],
      },
      {
        id: 'layer-page-header',
        tag: 'g',
        name: 'Page Title & Breadcrumb',
        visible: true,
        locked: false,
        expanded: true,
        attrs: {},
        children: [
          text(
            'breadcrumb-text',
            'Breadcrumb',
            58,
            99,
            'Semua Surat Masuk > Data Semua Surat Masuk Disposisi',
            '#c9b862',
            10,
            '500'
          ),
          text(
            'page-title-text',
            'Page Title',
            58,
            122,
            'Data Semua Surat Masuk',
            '#e7cf64',
            21,
            '700'
          ),
        ],
      },
      {
        id: 'layer-card-container',
        tag: 'g',
        name: 'Data Card Container',
        visible: true,
        locked: false,
        expanded: false,
        attrs: {},
        children: [
          rect('card-outer', 'Main Dark Card', 58, 134, 1336, 722, '#2d3238', {
            rx: '10',
            stroke: '#4f565f',
            'stroke-width': '1',
          }),
        ],
      },
      {
        id: 'layer-toolbar',
        tag: 'g',
        name: 'Search & Download Toolbar',
        visible: true,
        locked: false,
        expanded: false,
        attrs: {},
        children: [
          rect('search-input-box', 'Search Input Box', 70, 148, 178, 32, '#282d33', {
            rx: '4',
            stroke: '#555c65',
            'stroke-width': '1',
          }),
          text('search-placeholder', 'Search Placeholder', 81, 168, 'search', '#8d949c', 12, '400'),
          rect('search-btn', 'Search Button', 253, 148, 30, 32, '#e6d369', { rx: '4' }),
          circle('search-icon-ring', 'Search Lens', 267, 163, 4.2, 'none', {
            stroke: '#2c3238',
            'stroke-width': '1.6',
          }),
          line('search-icon-handle', 'Search Handle', 270, 166, 273.5, 169.5, '#2c3238', 1.6),
          rect('download-btn', 'Download Button', 289, 148, 126, 33, '#5da683', { rx: '5' }),
          rect('download-icon-doc', 'CSV Icon', 307, 157, 12, 15, 'none', {
            stroke: '#e8f5ee',
            'stroke-width': '1.4',
            rx: '1.5',
          }),
          text('download-icon-csv', 'CSV Tag', 308.5, 168, 'CSV', '#e8f5ee', 5.2, '700'),
          text('download-btn-label', 'Download Label', 327, 169, 'Download', '#ffffff', 14.5, '600'),
        ],
      },
      {
        id: 'layer-table-header',
        tag: 'g',
        name: 'Table Header Bar',
        visible: true,
        locked: false,
        expanded: false,
        attrs: {},
        children: [
          rect('thead-bg', 'Header Sage Bar', 70, 187, 1312, 39, '#74a892'),
          text('th-no', 'Col: No', 80, 211, 'No', '#1f2428', 11, '700'),
          text('th-input', 'Col: Tanggal Input', 109, 211, 'Tanggal Input', '#1f2428', 11, '700'),
          text('th-surat', 'Col: Tanggal Surat', 281, 211, 'Tanggal Surat', '#1f2428', 11, '700'),
          text('th-no-surat', 'Col: No. Surat Masuk', 394, 211, 'No. Surat Masuk', '#1f2428', 11, '700'),
          text('th-tentang', 'Col: Tentang', 492, 211, 'Tentang', '#1f2428', 11, '700'),
          text('th-file', 'Col: File', 782, 211, 'File', '#1f2428', 11, '700'),
          text('th-pengirim', 'Col: Pengirim Surat', 845, 211, 'Pengirim Surat', '#1f2428', 11, '700'),
          text('th-pembuat', 'Col: Pembuat Surat', 942, 211, 'Pembuat Surat', '#1f2428', 11, '700'),
        ],
      },
      buildRowsGroup(),
      {
        id: 'layer-pagination',
        tag: 'g',
        name: 'Scrollbar & Pagination Footer',
        visible: true,
        locked: false,
        expanded: false,
        attrs: {},
        children: [
          rect('hscroll-track', 'Table Scrollbar Track', 70, 795, 1312, 13, '#d7dbe0'),
          rect('hscroll-thumb', 'Table Scrollbar Thumb', 95, 796.5, 1020, 10, '#a3a8ae', {
            rx: '3',
          }),
          path('hscroll-left', 'Scroll Left Arrow', 'M82 798 L77 801.5 L82 805 Z', '#6b727a'),
          path('hscroll-right', 'Scroll Right Arrow', 'M1369 798 L1374 801.5 L1369 805 Z', '#6b727a'),
          text('show-label', 'Show Label', 70, 835, 'Show', '#dfe4e8', 12, '500'),
          rect('show-select-bg', 'Entries Select Box', 107, 818, 39, 25, '#2b3036', {
            rx: '4',
            stroke: '#5b636c',
            'stroke-width': '1',
          }),
          text('show-select-val', 'Selected Count', 114, 835, '10', '#f1f3f5', 12, '600'),
          path('show-select-arrow', 'Select Chevron', 'M134 828 L137.5 832 L141 828', 'none', {
            stroke: '#c9cfd6',
            'stroke-width': '1.4',
          }),
          text('entries-label', 'Entries Label', 153, 835, 'Entries', '#dfe4e8', 12, '500'),
          text(
            'entries-summary',
            'Entries Summary',
            726,
            837,
            'Showing 1 to 10 of 482 entries',
            '#e4e8ec',
            12.5,
            '500',
            { 'text-anchor': 'middle' }
          ),
          rect('page-prev-btn', 'Previous Page Button', 1265, 817, 29, 28, '#8a7e4a', { rx: '5' }),
          path('page-prev-icon', 'Prev Chevron', 'M1282 827 L1277 831 L1282 835', 'none', {
            stroke: '#2c3238',
            'stroke-width': '1.6',
          }),
          text('page-1-num', 'Page 1 Active', 1310, 835, '1', '#5ca9e6', 12.5, '600'),
          text('page-2-num', 'Page 2', 1337, 835, '2', '#8e959c', 12.5, '500'),
          rect('page-next-btn', 'Next Page Button', 1353, 817, 29, 28, '#e5cf62', { rx: '5' }),
          path('page-next-icon', 'Next Chevron', 'M1365 827 L1370 831 L1365 835', 'none', {
            stroke: '#2c3238',
            'stroke-width': '1.6',
          }),
        ],
      },
      {
        id: 'layer-browser-chrome',
        tag: 'g',
        name: 'Browser Chrome (Top Bar)',
        visible: true,
        locked: false,
        expanded: false,
        attrs: {},
        children: [
          rect('tab-bar-bg', 'Tab Bar Background', 0, 0, 1520, 42, '#f4ebe1'),
          rect('tab-active', 'Active Tab', 268, 8, 224, 34, '#fbf7f2', { rx: '10' }),
          circle('tab-1-icon', 'Tab 1 Emblem', 54, 23, 8, '#b58d2d'),
          text('tab-1-title', 'Tab 1 Title', 69, 27, 'APLIKASI TERPADU INFORMASI', '#4b433b', 9.5, '500'),
          circle('tab-2-icon', 'Tab 2 Emblem', 292, 23, 8, '#b58d2d'),
          text('tab-2-title', 'Tab 2 Title', 307, 27, 'APLIKASI TERPADU INFORMASI', '#2c2620', 9.5, '500'),
          text('tab-close-1', 'Tab 1 Close', 248, 27, '×', '#6d645b', 14, '400'),
          text('tab-close-2', 'Tab 2 Close', 474, 27, '×', '#6d645b', 14, '400'),
          text('tab-new-plus', 'New Tab Button', 512, 28, '+', '#4d453d', 18, '400'),
          rect('ask-gemini-btn', 'Browser Action Pill', 1168, 9, 108, 26, '#fff8ef', {
            rx: '13',
            stroke: '#e3d5c3',
            'stroke-width': '1',
          }),
          text('ask-gemini-txt', 'Browser Action Text', 1198, 26, 'Ask Gemini', '#5f554b', 11.5, '500'),
          line('win-min', 'Minimize Icon', 1320, 22, 1332, 22, '#5a5047', 1.4),
          rect('win-max', 'Maximize Icon', 1367, 16, 10, 10, 'none', {
            stroke: '#5a5047',
            'stroke-width': '1.3',
          }),
          text('win-close', 'Close Window Icon', 1412, 27, '×', '#5a5047', 17, '400'),
          rect('addr-bar-bg', 'Address Bar Strip', 0, 42, 1520, 44, '#faf6f0'),
          line('addr-bar-border', 'Address Bar Rule', 0, 86, 1520, 86, '#ddd3c8', 1),
          rect('url-field', 'URL Field', 150, 49, 1020, 30, '#f0e7dc', { rx: '15' }),
          text(
            'url-text',
            'URL Text',
            188,
            69,
            'astina.polri.go.id/semua-surat-masuk',
            '#2e2721',
            13,
            '500'
          ),
          rect('paused-pill', 'Profile Badge', 1310, 49, 82, 30, '#f6e1cb', { rx: '15' }),
          text('paused-txt', 'Profile Label', 1344, 68, 'Paused', '#6f4e2a', 12, '500'),
        ],
      },
      {
        id: 'layer-taskbar',
        tag: 'g',
        name: 'Windows Taskbar',
        visible: true,
        locked: false,
        expanded: false,
        attrs: {},
        children: [
          rect('taskbar-bg', 'Taskbar Background', 0, 856, 1520, 44, '#1b2026'),
          line('taskbar-top-border', 'Taskbar Top Edge', 0, 856, 1520, 856, '#2f363e', 1),
          rect('tb-win-logo', 'Start Button', 16, 870, 16, 16, '#e5e9ee', { rx: '1' }),
          circle('tb-search-ring', 'Search Icon', 67, 877, 6, 'none', {
            stroke: '#d8dee6',
            'stroke-width': '1.5',
          }),
          circle('tb-chrome-icon', 'Chrome Icon', 164, 878, 10, '#34a853'),
          circle('tb-chrome-core', 'Chrome Core', 164, 878, 4.2, '#4285f4', {
            stroke: '#ffffff',
            'stroke-width': '1.4',
          }),
          rect('tb-folder-icon', 'Explorer Icon', 210, 869, 20, 16, '#f4c542', { rx: '2' }),
          rect('tb-excel-icon', 'Excel Icon', 402, 868, 20, 19, '#1d6f42', { rx: '2' }),
          rect('tb-word-icon', 'Word Icon', 450, 868, 20, 19, '#2b579a', { rx: '2' }),
          text('tb-lang', 'Language Indicator', 1280, 882, 'ENG', '#e5e9ee', 11.5, '500'),
          text('tb-clock', 'System Time', 1352, 874, '14:52', '#e5e9ee', 11.5, '500', {
            'text-anchor': 'middle',
          }),
          text('tb-date', 'System Date', 1352, 889, '29/09/2026', '#cbd2d9', 10.5, '400', {
            'text-anchor': 'middle',
          }),
        ],
      },
    ],
  };
}
