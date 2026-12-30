/* ==========================================================================
   INVITATION - TTDN2
   JavaScript thuần: Mở phong bì 3D, Scroll Reveal, RSVP & Pháo giấy Canvas
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'ttdn2_invitation_rsvp_v1';
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Các phần tử DOM chính
  const body = document.body;
  const openingScreen = document.getElementById('openingScreen');
  const envelopeStage = document.getElementById('envelopeStage');
  const envelope = document.getElementById('envelope');
  const openEnvelopeBtn = document.getElementById('openEnvelopeBtn');
  const replayEnvelopeBtn = document.getElementById('replayEnvelopeBtn');
  const invitationContent = document.getElementById('invitationContent');

  // Phần tử RSVP
  const rsvpFormArea = document.getElementById('rsvpFormArea');
  const rsvpResult = document.getElementById('rsvpResult');
  const guestNameInput = document.getElementById('guestNameInput');
  const gearChips = Array.from(document.querySelectorAll('.gear-chip'));
  const confirmBtn = document.getElementById('confirmBtn');
  const declineBtn = document.getElementById('declineBtn');
  const celebrateAgainBtn = document.getElementById('celebrateAgainBtn');
  const resetRsvpBtn = document.getElementById('resetRsvpBtn');

  // Phần tử hiển thị kết quả RSVP
  const resultStampWrap = document.querySelector('.result-stamp-wrap');
  const resultBadge = document.getElementById('resultBadge');
  const resultTitle = document.getElementById('resultTitle');
  const resultMessage = document.getElementById('resultMessage');
  const resultPassSummary = document.getElementById('resultPassSummary');
  const summaryGuest = document.getElementById('summaryGuest');
  const summaryGear = document.getElementById('summaryGear');
  const summaryCode = document.getElementById('summaryCode');

  let isEnvelopeAnimating = false;

  let currentGuestKey = STORAGE_KEY;

  /* ========================================================================
     1. CÁ NHÂN HÓA TÙY CHỌN QUA URL (?guest=Tên+Khách+Mời hoặc ?to=...)
     ======================================================================== */
  function getGuestNameFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = (params.get('guest') || params.get('to') || '').trim();
      if (fromQuery) return fromQuery;

      if (window.location.hash && window.location.hash.indexOf('guest=') !== -1) {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        return (hashParams.get('guest') || '').trim();
      }
    } catch (_) {
      // Bỏ qua an toàn nếu trình duyệt không hỗ trợ URLSearchParams
    }
    return '';
  }

  function applyUrlGuestPersonalization() {
    const guestName = getGuestNameFromUrl();
    if (!guestName) return;

    // Tách khóa lưu trạng thái RSVP theo từng khách mời
    currentGuestKey = STORAGE_KEY + '_' + encodeURIComponent(guestName.toLowerCase());

    // Cập nhật tiêu đề tab trình duyệt
    document.title = 'Thư Mời Gửi ' + guestName + ' — TTDN2';

    // Cập nhật phong bì & mục "Đối tượng được mời"
    document.querySelectorAll('[data-guest-slot]').forEach(function (el) {
      el.textContent = guestName;
    });

    // Cập nhật lời chào trong phần Lời nhắn
    const greetingEl = document.querySelector('[data-guest-greeting]');
    if (greetingEl) {
      greetingEl.textContent = 'Kính gửi ' + guestName + ',';
    }

    // Điền sẵn tên ở ô Xác nhận tham dự
    if (guestNameInput && !guestNameInput.value) {
      guestNameInput.value = guestName;
    }

    // Ẩn nút "Tạo link mời riêng" khi người nhận đang xem thư mời của họ
    const shortcut = document.getElementById('createLinkShortcut');
    if (shortcut) {
      shortcut.hidden = true;
    }
  }

  /* ========================================================================
     2. HIỆU ỨNG PHÁO GIẤY CANVAS (NHẸ, TỰ DỪNG KHI KẾT THÚC)
     ======================================================================== */
  const confetti = (function createConfettiEngine() {
    const canvas = document.getElementById('confettiCanvas');
    if (!canvas) {
      return { burst: function () {} };
    }

    const ctx = canvas.getContext('2d');
    const colors = ['#E83E7C', '#FF7AA8', '#FFB3C6', '#FFC8DD', '#9B5DE5', '#FF8FAB'];
    let particles = [];
    let rafId = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    window.addEventListener('resize', resize);
    resize();

    function spawn(options) {
      if (prefersReducedMotion) return;

      const count = options.count || 70;
      const originX = typeof options.x === 'number' ? options.x : window.innerWidth * 0.5;
      const originY = typeof options.y === 'number' ? options.y : window.innerHeight * 0.55;
      const spread = options.spread || Math.PI * 1.1;
      const baseAngle = typeof options.angle === 'number' ? options.angle : -Math.PI / 2;

      for (let i = 0; i < count; i++) {
        const angle = baseAngle + (Math.random() - 0.5) * spread;
        const speed = 4 + Math.random() * 9.5;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - Math.random() * 2.5,
          size: 6 + Math.random() * 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.24,
          gravity: 0.2 + Math.random() * 0.08,
          drag: 0.985,
          life: 1,
          decay: 0.008 + Math.random() * 0.007,
          shape: Math.random() > 0.35 ? 'rect' : 'circle'
        });
      }

      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function tick() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.life -= p.decay;

        if (p.life <= 0 || p.y > window.innerHeight + 30) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'rect') {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (particles.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        rafId = null;
      }
    }

    function celebrate() {
      spawn({
        count: 65,
        x: window.innerWidth * 0.25,
        y: window.innerHeight * 0.62,
        angle: -Math.PI * 0.38,
        spread: 1.05
      });
      spawn({
        count: 65,
        x: window.innerWidth * 0.75,
        y: window.innerHeight * 0.62,
        angle: -Math.PI * 0.62,
        spread: 1.05
      });
      setTimeout(function () {
        spawn({
          count: 45,
          x: window.innerWidth * 0.5,
          y: window.innerHeight * 0.45,
          angle: -Math.PI / 2,
          spread: Math.PI * 1.4
        });
      }, 180);
    }

    return {
      burst: spawn,
      celebrate: celebrate
    };
  })();

  /* ========================================================================
     3. MỞ PHONG BÌ & CHUYỂN CẢNH SANG NỘI DUNG THƯ MỜI
     ======================================================================== */
  function openInvitation() {
    if (isEnvelopeAnimating || body.classList.contains('state-opened')) return;
    isEnvelopeAnimating = true;

    if (openEnvelopeBtn) {
      openEnvelopeBtn.disabled = true;
    }

    envelope.classList.add('is-opening');

    // Bắn pháo giấy nhẹ ngay từ tâm phong bì
    const rect = envelope.getBoundingClientRect();
    setTimeout(function () {
      confetti.burst({
        count: 48,
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height * 0.35,
        angle: -Math.PI / 2,
        spread: Math.PI * 1.2
      });
    }, 220);

    const revealDelay = prefersReducedMotion ? 120 : 920;
    setTimeout(function () {
      openingScreen.classList.add('is-hidden');
      body.classList.remove('state-sealed');
      body.classList.add('state-opened');
      invitationContent.setAttribute('aria-hidden', 'false');
      window.scrollTo({ top: 0, behavior: 'instant' });
      initScrollReveal();
      isEnvelopeAnimating = false;
    }, revealDelay);
  }

  function closeInvitationAndReplay() {
    if (isEnvelopeAnimating) return;

    window.scrollTo({ top: 0, behavior: 'smooth' });
    envelope.classList.remove('is-opening');
    if (openEnvelopeBtn) {
      openEnvelopeBtn.disabled = false;
    }

    body.classList.remove('state-opened');
    body.classList.add('state-sealed');
    invitationContent.setAttribute('aria-hidden', 'true');
    openingScreen.classList.remove('is-hidden');
  }

  if (openEnvelopeBtn) {
    openEnvelopeBtn.addEventListener('click', openInvitation);
  }

  if (envelopeStage) {
    envelopeStage.addEventListener('click', openInvitation);
    envelopeStage.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openInvitation();
      }
    });
  }

  if (replayEnvelopeBtn) {
    replayEnvelopeBtn.addEventListener('click', closeInvitationAndReplay);
  }

  /* ========================================================================
     4. SCROLL REVEAL CHO CÁC KHỐI NỘI DUNG
     ======================================================================== */
  let revealInitialized = false;

  function initScrollReveal() {
    const items = document.querySelectorAll('.reveal-item');
    if (!items.length) return;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    if (revealInitialized) {
      items.forEach(function (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.95) {
          el.classList.add('is-visible');
        }
      });
      return;
    }

    revealInitialized = true;

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    items.forEach(function (el) {
      observer.observe(el);
    });
  }

  /* ========================================================================
     5. XÁC NHẬN THAM DỰ (RSVP)
     ======================================================================== */
  function getSelectedGears() {
    return gearChips
      .filter(function (chip) {
        return chip.classList.contains('is-selected');
      })
      .map(function (chip) {
        return chip.getAttribute('data-gear') || chip.textContent.trim();
      });
  }

  function generatePassCode() {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return 'TTDN2-VIP-' + randomNum;
  }

  function saveRsvpState(data) {
    try {
      localStorage.setItem(currentGuestKey, JSON.stringify(data));
    } catch (_) {
      // Một số trình duyệt chặn localStorage ở chế độ riêng tư -> bỏ qua an toàn
    }
  }

  function loadRsvpState() {
    try {
      const raw = localStorage.getItem(currentGuestKey);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function clearRsvpState() {
    try {
      localStorage.removeItem(currentGuestKey);
    } catch (_) {
      // Bỏ qua an toàn
    }
  }

  function renderRsvpResult(state, withEffect) {
    rsvpFormArea.hidden = true;
    rsvpResult.hidden = false;

    const displayName = state.guestName || 'Quý Đại Biểu Danh Dự';

    if (state.status === 'confirmed') {
      if (resultStampWrap) resultStampWrap.hidden = false;
      resultBadge.textContent = '✓ XÁC NHẬN THAM DỰ THÀNH CÔNG';
      resultBadge.classList.remove('is-declined');
      resultTitle.textContent = 'Tuyệt vời! Hẹn gặp ' + displayName + ' tại buổi họp!';
      resultMessage.textContent =
        'Ban Tổ Chức & các Thực tập sinh đã nhận được tín hiệu! Chỗ ngồi VIP, tinh thần sẵn sàng và những trang báo cáo nóng hổi đang chờ Quý zị kiểm chứng.';

      resultPassSummary.hidden = false;
      summaryGuest.textContent = displayName;
      summaryGear.textContent =
        state.gears && state.gears.length > 0
          ? state.gears.join(' • ')
          : '✨ Tinh thần công tâm & nụ cười rạng rỡ';
      summaryCode.textContent = state.code || generatePassCode();

      if (celebrateAgainBtn) celebrateAgainBtn.hidden = false;

      if (withEffect) {
        confetti.celebrate();
      }
    } else {
      if (resultStampWrap) resultStampWrap.hidden = true;
      resultBadge.textContent = '💌 ĐÃ GHI NHẬN PHẢN HỒI';
      resultBadge.classList.add('is-declined');
      resultTitle.textContent = 'Tiếc quá! Hẹn gặp ' + displayName + ' ở dịp tới nhé!';
      resultMessage.textContent =
        'Cảm ơn Quý zị đã phản hồi cho Ban Tổ Chức. Nếu lịch trình thay đổi phút chót, cánh cửa phòng họp và cây bút đỏ VIP vẫn luôn sẵn sàng chào đón Quý zị!';

      resultPassSummary.hidden = true;
      if (celebrateAgainBtn) celebrateAgainBtn.hidden = true;
    }

    // Re-trigger stamp animation cleanly when newly confirmed
    if (withEffect && resultStampWrap && !resultStampWrap.hidden) {
      const stampImg = resultStampWrap.querySelector('.result-stamp-img');
      if (stampImg) {
        stampImg.style.animation = 'none';
        // Force reflow
        void stampImg.offsetWidth;
        stampImg.style.animation = '';
      }
    }
  }

  gearChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      const selected = chip.classList.toggle('is-selected');
      chip.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
  });

  // Đảm bảo khi nhấn link nhảy thẳng tới phần RSVP, các khối trên đường cuộn đều hiện rõ
  const topJumpLink = document.querySelector('.top-link');
  if (topJumpLink) {
    topJumpLink.addEventListener('click', function () {
      document.querySelectorAll('.reveal-item').forEach(function (el) {
        el.classList.add('is-visible');
      });
    });
  }

  if (confirmBtn) {
    confirmBtn.addEventListener('click', function () {
      const state = {
        status: 'confirmed',
        guestName: guestNameInput ? guestNameInput.value.trim() : '',
        gears: getSelectedGears(),
        code: generatePassCode(),
        confirmedAt: new Date().toISOString()
      };
      saveRsvpState(state);
      renderRsvpResult(state, true);
    });
  }

  if (declineBtn) {
    declineBtn.addEventListener('click', function () {
      const state = {
        status: 'declined',
        guestName: guestNameInput ? guestNameInput.value.trim() : '',
        gears: [],
        code: '',
        confirmedAt: new Date().toISOString()
      };
      saveRsvpState(state);
      renderRsvpResult(state, false);
    });
  }

  if (celebrateAgainBtn) {
    celebrateAgainBtn.addEventListener('click', function () {
      confetti.celebrate();
    });
  }

  if (resetRsvpBtn) {
    resetRsvpBtn.addEventListener('click', function () {
      clearRsvpState();
      rsvpResult.hidden = true;
      rsvpFormArea.hidden = false;
      if (guestNameInput) {
        guestNameInput.focus();
      }
    });
  }

  /* ========================================================================
     KHỞI TẠO BAN ĐẦU
     ======================================================================== */
  applyUrlGuestPersonalization();

  const savedRsvp = loadRsvpState();
  if (savedRsvp && savedRsvp.status) {
    if (guestNameInput && savedRsvp.guestName) {
      guestNameInput.value = savedRsvp.guestName;
    }
    renderRsvpResult(savedRsvp, false);
  }
})();
