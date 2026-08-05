/**
 * HUP SIT - Advanced Interactive Engine
 */

// --- 1. Custom Premium Cursor (Blend Mode) ---
const cursor = document.getElementById('custom-cursor');
const follower = document.getElementById('custom-cursor-follower');
let mouseX = -1000, mouseY = -1000;
let cursorX = -1000, cursorY = -1000;
let followerX = -1000, followerY = -1000;

document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
});

// Lerp function for smooth movements
const lerp = (start, end, factor) => {
    return start + (end - start) * factor;
};

const renderCursor = () => {
    if (cursor && follower) {
        cursorX = lerp(cursorX, mouseX, 0.4);
        cursorY = lerp(cursorY, mouseY, 0.4);
        
        followerX = lerp(followerX, mouseX, 0.15);
        followerY = lerp(followerY, mouseY, 0.15);

        cursor.style.transform = `translate(${cursorX}px, ${cursorY}px)`;
        follower.style.transform = `translate(${followerX}px, ${followerY}px)`;
    }
    requestAnimationFrame(renderCursor);
};
renderCursor();

// Add classes based on hover data-cursor
document.querySelectorAll('[data-cursor]').forEach(el => {
    el.addEventListener('mouseenter', () => {
        const type = el.getAttribute('data-cursor');
        document.body.classList.add(`cursor-${type}`);
    });
    el.addEventListener('mouseleave', () => {
        const type = el.getAttribute('data-cursor');
        document.body.classList.remove(`cursor-${type}`);
    });
});

// Implicit hover for texts
document.querySelectorAll('h1, h2, p').forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('cursor-text'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-text'));
});

// --- 2. Magnetic Elements ---
const magnetics = document.querySelectorAll('.magnetic');
magnetics.forEach(btn => {
    btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        const distX = e.clientX - centerX;
        const distY = e.clientY - centerY;
        
        // Puxar o botão (força magnética)
        const force = 0.3; // Ajuste para mais ou menos atração
        btn.style.transform = `translate(${distX * force}px, ${distY * force}px)`;
        
        document.body.classList.add('cursor-hover');
    });

    btn.addEventListener('mouseleave', () => {
        btn.style.transform = `translate(0px, 0px)`;
        document.body.classList.remove('cursor-hover');
    });
});

// --- 3. Text Stagger Reveal Setup ---
// Break text into spans before observer runs
document.querySelectorAll('.stagger-text').forEach(el => {
    const text = el.innerText;
    const words = text.split(' ');
    el.innerHTML = '';
    words.forEach((word, index) => {
        const span = document.createElement('span');
        span.className = 'stagger-word';
        // HTML entities for spaces
        span.innerHTML = word + '&nbsp;';
        // Add cascade delay
        span.style.transitionDelay = `${index * 0.05}s`;
        el.appendChild(span);
    });
});


// --- 4. Scroll Reveal & Parallax Engine ---
const initScrollObserver = () => {
    const header = document.querySelector('.header');
    
    // Header Glassmorphism dynamic
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });

    const observerOptions = { root: null, rootMargin: '0px', threshold: 0.15 };
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
            }
        });
    }, observerOptions);

    document.querySelectorAll('.reveal, .reveal-scale, .reveal-left, .reveal-right, .stagger-text').forEach(el => {
        observer.observe(el);
    });

    window.addEventListener('scroll', () => {
        const scrolled = window.scrollY;
        document.querySelectorAll('.parallax-inner').forEach(el => {
            const speed = 0.05;
            el.style.transform = `translateY(${scrolled * speed}px)`;
        });
    });
};

// --- 5. Advanced Canvas Particle System ---
const canvas = document.getElementById('particle-canvas');
const ctx = canvas.getContext('2d');

let width, height;
let particles = [];

const resizeCanvas = () => {
    width = window.innerWidth;
    height = document.querySelector('.hero').offsetHeight;
    canvas.width = width;
    canvas.height = height;
    initParticles();
};
window.addEventListener('resize', resizeCanvas);

class Particle {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.baseSize = Math.random() * 1.5 + 0.5;
        this.size = this.baseSize;
        this.baseVx = (Math.random() - 0.5) * 0.3;
        this.baseVy = (Math.random() - 0.5) * 0.3;
        this.vx = this.baseVx;
        this.vy = this.baseVy;
        
        const colors = ['#4285F4', '#EA4335', '#FBBC04', '#34A853', '#8A2BE2'];
        this.color = colors[Math.floor(Math.random() * colors.length)];
        this.baseAlpha = Math.random() * 0.5 + 0.1;
        this.alpha = this.baseAlpha;
    }

    update() {
        const dx = mouseX - this.x;
        const adjustedMouseY = mouseY - window.scrollY; 
        const dy = adjustedMouseY - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        const interactionRadius = 150;

        if (distance < interactionRadius) {
            const force = (interactionRadius - distance) / interactionRadius;
            this.vx -= (dx / distance) * force * 0.5;
            this.vy -= (dy / distance) * force * 0.5;
            this.size = this.baseSize + (force * 3);
            this.alpha = this.baseAlpha + (force * 0.5);
        } else {
            this.vx += (this.baseVx - this.vx) * 0.05;
            this.vy += (this.baseVy - this.vy) * 0.05;
            this.size += (this.baseSize - this.size) * 0.1;
            this.alpha += (this.baseAlpha - this.alpha) * 0.1;
        }

        this.vx *= 0.98;
        this.vy *= 0.98;

        this.x += this.vx;
        this.y += this.vy;

        if (this.x < 0) this.x = width;
        if (this.x > width) this.x = 0;
        if (this.y < 0) this.y = height;
        if (this.y > height) this.y = 0;
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.alpha;
        
        if (this.size > this.baseSize * 1.5) {
            ctx.shadowBlur = 10;
            ctx.shadowColor = this.color;
        } else {
            ctx.shadowBlur = 0;
        }
        
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
    }
}

const initParticles = () => {
    particles = [];
    const numParticles = Math.floor((width * height) / 4000);
    for (let i = 0; i < numParticles; i++) {
        particles.push(new Particle());
    }
};

const animateParticles = () => {
    ctx.clearRect(0, 0, width, height);
    particles.forEach(p => { p.update(); p.draw(); });
    requestAnimationFrame(animateParticles);
};

// --- Initialize ---
document.addEventListener('DOMContentLoaded', () => {
    resizeCanvas();
    animateParticles();
    initScrollObserver();
    
    setTimeout(() => {
        document.querySelectorAll('.hero-content').forEach(el => el.classList.add('active'));
        // Activate hero stagger text explicitly on load
        document.querySelectorAll('.hero .stagger-text').forEach(el => el.classList.add('active'));
    }, 100);
});

// --- Icons Track Horizontal Flow ---
const iconsTrack = document.querySelector('.icons-track');
if (iconsTrack) {
    let scrollPos = 0;
    const animateScroll = () => {
        scrollPos -= 0.5;
        if (Math.abs(scrollPos) > (iconsTrack.scrollWidth / 2)) {
            scrollPos = 0;
        }
        iconsTrack.style.transform = `translateX(${scrollPos}px)`;
        requestAnimationFrame(animateScroll);
    };
    animateScroll();
}
