import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
}

/**
 * الشعار الرسمي المعتمد للجامعة التقنية الوسطى (Middle Technical University - MTU)
 * يتميز بالترس التقني الهندسي، كتاب العلم، والشعلة الأكاديمية بالألوان المؤسسية (Navy & Gold)
 */
export const MtuLogo: React.FC<LogoProps> = ({ className = '', size = 80 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 180 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="شعار الجامعة التقنية الوسطى"
      role="img"
    >
      {/* 1. الترس التقني الهندسي الخارجي (Cogwheel - رمز التعليم التقني) */}
      <circle cx="90" cy="90" r="82" fill="#002B49" />
      
      {/* أسنان الترس الهندسي (12 سناً متناظراً) */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle, idx) => (
        <rect
          key={idx}
          x="84"
          y="2"
          width="12"
          height="10"
          rx="2"
          fill="#002B49"
          transform={`rotate(${angle} 90 90)`}
        />
      ))}

      {/* حلقة داخلية ذهبية */}
      <circle cx="90" cy="90" r="76" stroke="#D97706" strokeWidth="2.5" fill="#FFFFFF" />
      <circle cx="90" cy="90" r="72" stroke="#002B49" strokeWidth="1" strokeDasharray="3 2" />

      {/* 2. كتاب المعرفة الأكاديمي والتقني في القاعدة */}
      <path
        d="M52 128C64 122 78 123 90 128C102 123 116 122 128 128V137C116 131 102 132 90 137C78 132 64 131 52 137V128Z"
        fill="#D97706"
      />
      <path
        d="M54 125C66 120 79 121 90 125C101 121 114 120 126 125V133C114 128 101 129 90 133C79 129 66 128 54 133V125Z"
        fill="#002B49"
      />

      {/* خطوط صفحات الكتاب */}
      <line x1="62" y1="128" x2="84" y2="128" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" />
      <line x1="96" y1="128" x2="118" y2="128" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" />

      {/* 3. الصرح التقني المركزي والشعلة / الدوائر الرقمية */}
      {/* أعمدة وبرج المعرفة التقنية */}
      <path
        d="M74 120L78 68H102L106 120H74Z"
        fill="#002B49"
      />
      <path
        d="M82 120L84 74H96L98 120H82Z"
        fill="#FFFFFF"
      />

      {/* المسار التقني والمحراب الأوسط */}
      <path
        d="M86 120L87 84H93L94 120H86Z"
        fill="#D97706"
      />

      {/* شعلة العلم والتقنية وقوس الابتكار */}
      <path
        d="M90 38C84 48 80 54 90 66C100 54 96 48 90 38Z"
        fill="#D97706"
      />
      <circle cx="90" cy="54" r="3.5" fill="#002B49" />

      {/* مسارات إلكترونية وتقنية جانبية (Circuits & Technology Orbits) */}
      <path
        d="M60 92C60 76 72 64 90 64C108 64 120 76 120 92"
        stroke="#D97706"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="60" cy="92" r="3.5" fill="#002B49" />
      <circle cx="120" cy="92" r="3.5" fill="#002B49" />

      {/* 4. الكتابة العربية الدائرية: الجامعة التقنية الوسطى */}
      <path id="mtu-curve-top" d="M 34 90 A 56 56 0 0 1 146 90" fill="none" />
      <text fontSize="9.5" fontWeight="700" fill="#002B49" textAnchor="middle">
        <textPath href="#mtu-curve-top" startOffset="50%">
          الجامعة التقنية الوسطى
        </textPath>
      </text>

      {/* الاسم بالإنجليزية والاختصار MTU في الأسفل */}
      <text
        x="90"
        y="152"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="700"
        fill="#002B49"
        letterSpacing="0.8"
      >
        MIDDLE TECHNICAL UNIVERSITY
      </text>

      <text
        x="90"
        y="163"
        textAnchor="middle"
        fontSize="8"
        fontWeight="800"
        fill="#D97706"
        letterSpacing="1.5"
      >
        MTU • 2014
      </text>
    </svg>
  );
};
