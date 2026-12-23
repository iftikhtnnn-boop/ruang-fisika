# ==========================================================================
# Ruang Fisika - generator aset audio Sound Library
# Membuat file WAV nyata (16-bit PCM mono, 22.050 Hz) secara sintetis.
# Jalankan: powershell -ExecutionPolicy Bypass -File tools\generate-audio.ps1
# ==========================================================================
$ErrorActionPreference = "Stop"
$outDir = Join-Path (Split-Path $PSScriptRoot -Parent) "assets\audio\library"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$code = @'
using System;
using System.IO;
using System.Text;
using System.Collections.Generic;

public static class AudioGen
{
    const int SR = 22050;
    static Random rng;

    static double Noise() { return rng.NextDouble() * 2.0 - 1.0; }
    static double[] Buf(double sec) { return new double[(int)(sec * SR)]; }

    static void Lowpass(double[] x, double fc)
    {
        double a = Math.Exp(-2.0 * Math.PI * fc / SR);
        double y = 0;
        for (int i = 0; i < x.Length; i++) { y = (1 - a) * x[i] + a * y; x[i] = y; }
    }

    static void Highpass(double[] x, double fc)
    {
        double a = Math.Exp(-2.0 * Math.PI * fc / SR);
        double y = 0, prev = 0;
        for (int i = 0; i < x.Length; i++) { y = a * (y + x[i] - prev); prev = x[i]; x[i] = y; }
    }

    static void Bandpass(double[] x, double f0, double q)
    {
        double w0 = 2 * Math.PI * f0 / SR;
        double alpha = Math.Sin(w0) / (2 * q);
        double b0 = alpha, b2 = -alpha, a0 = 1 + alpha, a1 = -2 * Math.Cos(w0), a2 = 1 - alpha;
        b0 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
        double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (int i = 0; i < x.Length; i++)
        {
            double y = b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2;
            x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y;
        }
    }

    static double Peak(double[] x)
    {
        double p = 0;
        for (int i = 0; i < x.Length; i++) { double v = Math.Abs(x[i]); if (v > p) p = v; }
        return p;
    }

    static void Scale(double[] x, double target)
    {
        double p = Peak(x);
        if (p <= 0) return;
        double g = target / p;
        for (int i = 0; i < x.Length; i++) x[i] *= g;
    }

    static void Mix(double[] dst, double[] src, int offset, double gain)
    {
        for (int i = 0; i < src.Length; i++)
        {
            int j = offset + i;
            if (j >= 0 && j < dst.Length) dst[j] += src[i] * gain;
        }
    }

    static void WriteWav(string path, double[] x)
    {
        double peak = Peak(x);
        double g = peak > 0 ? 0.85 / peak : 1.0;
        int fade = (int)(0.02 * SR);
        using (var bw = new BinaryWriter(File.Create(path)))
        {
            int bytes = x.Length * 2;
            bw.Write(Encoding.ASCII.GetBytes("RIFF"));
            bw.Write(36 + bytes);
            bw.Write(Encoding.ASCII.GetBytes("WAVE"));
            bw.Write(Encoding.ASCII.GetBytes("fmt "));
            bw.Write(16);
            bw.Write((short)1);
            bw.Write((short)1);
            bw.Write(SR);
            bw.Write(SR * 2);
            bw.Write((short)2);
            bw.Write((short)16);
            bw.Write(Encoding.ASCII.GetBytes("data"));
            bw.Write(bytes);
            for (int i = 0; i < x.Length; i++)
            {
                double f = 1.0;
                if (i < fade) f = i / (double)fade;
                else if (i > x.Length - fade) f = (x.Length - i) / (double)fade;
                double v = x[i] * g * f * 32767.0;
                if (v > 32767) v = 32767;
                if (v < -32768) v = -32768;
                bw.Write((short)v);
            }
        }
    }

    /* ---------------- Suara alam ---------------- */

    static double[] Rain()
    {
        var x = Buf(6.0);
        for (int i = 0; i < x.Length; i++) x[i] = Noise() * 0.5;
        Highpass(x, 700);
        Lowpass(x, 9000);
        for (int i = 0; i < x.Length; i++) x[i] *= 0.55;
        for (int k = 0; k < 260; k++)
        {
            double t0 = rng.NextDouble() * 5.8;
            double f = 1500 + rng.NextDouble() * 4000;
            double amp = 0.04 + rng.NextDouble() * 0.16;
            int s = (int)(t0 * SR), len = (int)(0.01 * SR);
            for (int j = 0; j < len && s + j < x.Length; j++)
            {
                double env = Math.Exp(-j / (0.0022 * SR));
                x[s + j] += amp * env * Math.Sin(2 * Math.PI * f * j / SR);
            }
        }
        return x;
    }

    static double[] Ocean()
    {
        var x = Buf(8.0);
        var raw = Buf(8.0);
        for (int i = 0; i < raw.Length; i++) raw[i] = Noise();
        Lowpass(raw, 900);
        Lowpass(raw, 900);
        for (int i = 0; i < x.Length; i++)
        {
            double t = i / (double)SR;
            double swell = 0.5 - 0.5 * Math.Cos(2 * Math.PI * t / 4.0);
            x[i] = raw[i] * (0.18 + 0.82 * Math.Pow(swell, 2.4));
        }
        foreach (double center in new double[] { 2.0, 6.0 })
        {
            var foam = Buf(2.2);
            for (int j = 0; j < foam.Length; j++) foam[j] = Noise();
            Highpass(foam, 1200);
            for (int j = 0; j < foam.Length; j++)
            {
                double tt = j / (double)SR;
                foam[j] *= Math.Exp(-tt / 0.55) * Math.Min(1, tt / 0.05);
            }
            Scale(foam, 0.32);
            Mix(x, foam, (int)((center - 0.5) * SR), 1.0);
        }
        var rum = Buf(8.0);
        for (int i = 0; i < rum.Length; i++) rum[i] = Noise();
        Lowpass(rum, 120);
        Lowpass(rum, 120);
        Scale(rum, 0.22);
        for (int i = 0; i < x.Length; i++) x[i] += rum[i];
        return x;
    }

    static double[] Wind()
    {
        var x = Buf(7.0);
        var raw = Buf(7.0);
        for (int i = 0; i < raw.Length; i++) raw[i] = Noise();
        double low = 0, band = 0;
        for (int i = 0; i < x.Length; i++)
        {
            double t = i / (double)SR;
            double fc = 380 + 420 * (0.5 + 0.5 * Math.Sin(2 * Math.PI * t / 5.5 + 0.4)) + 120 * Math.Sin(2 * Math.PI * t / 1.7);
            double f = 2 * Math.Sin(Math.PI * Math.Min(fc, 5000) / SR);
            double qd = 0.55;
            double high = raw[i] - low - qd * band;
            band += f * high;
            low += f * band;
            double gust = 0.45 + 0.55 * Math.Pow(0.5 + 0.5 * Math.Sin(2 * Math.PI * t / 3.1 - 1.2), 1.6);
            x[i] = band * gust;
        }
        return x;
    }

    static double[] Thunder()
    {
        var x = Buf(6.5);
        var rum = Buf(6.5);
        for (int i = 0; i < rum.Length; i++) rum[i] = Noise();
        Lowpass(rum, 200); Lowpass(rum, 200); Lowpass(rum, 200);
        for (int i = 0; i < rum.Length; i++)
        {
            double t = i / (double)SR;
            double env = t < 0.15 ? 0 : Math.Exp(-(t - 0.15) / 1.6);
            double mod = 0.55 + 0.45 * Math.Sin(2 * Math.PI * t * 0.9 + 3 * Math.Sin(2 * Math.PI * t * 0.33));
            rum[i] *= env * mod;
        }
        Scale(rum, 0.55);
        var crack = Buf(0.5);
        for (int i = 0; i < crack.Length; i++) crack[i] = Noise();
        Highpass(crack, 800);
        for (int i = 0; i < crack.Length; i++) crack[i] *= Math.Exp(-(i / (double)SR) / 0.09);
        Scale(crack, 0.5);
        Mix(x, crack, (int)(0.12 * SR), 1.0);
        Mix(x, rum, 0, 1.0);
        return x;
    }

    static double[] Birds()
    {
        var x = Buf(5.0);
        double t = 0.3;
        while (t < 4.5)
        {
            int notes = 1 + rng.Next(3);
            for (int k = 0; k < notes; k++)
            {
                double dur = 0.05 + rng.NextDouble() * 0.09;
                double f0 = 2100 + rng.NextDouble() * 1700;
                double sweep = (rng.NextDouble() - 0.35) * 1800;
                int s = (int)(t * SR), len = (int)(dur * SR);
                for (int j = 0; j < len && s + j < x.Length; j++)
                {
                    double tt = j / (double)SR;
                    double ph = 2 * Math.PI * (f0 * tt + 0.5 * sweep * tt * tt / dur);
                    double env = Math.Sin(Math.PI * j / (double)len);
                    x[s + j] += 0.35 * env * Math.Sin(ph + 0.6 * Math.Sin(2 * Math.PI * 45 * tt));
                }
                t += dur + 0.035;
            }
            t += 0.18 + rng.NextDouble() * 0.4;
        }
        return x;
    }

    /* ---------------- Suara lingkungan ---------------- */

    static double[] Bell()
    {
        var x = Buf(5.6);
        double[] strike = { 0.15, 1.7, 3.25, 4.8 };
        double[] f = { 1046.5, 2093, 2637, 3136, 4186 };
        double[] a = { 1.0, 0.5, 0.32, 0.22, 0.12 };
        double[] dec = { 1.5, 0.9, 0.6, 0.45, 0.3 };
        foreach (double st in strike)
        {
            int s = (int)(st * SR);
            for (int j = 0; s + j < x.Length && j < 2.2 * SR; j++)
            {
                double tt = j / (double)SR;
                double trem = 1 + 0.15 * Math.Sin(2 * Math.PI * 7.5 * tt);
                double v = 0;
                for (int p = 0; p < f.Length; p++) v += a[p] * Math.Exp(-tt / dec[p]) * Math.Sin(2 * Math.PI * f[p] * tt);
                x[s + j] += v * trem * 0.3;
            }
        }
        return x;
    }

    static double[] Vehicle()
    {
        var x = Buf(5.0);
        for (int i = 0; i < x.Length; i++)
        {
            double t = i / (double)SR;
            double env = Math.Exp(-Math.Pow((t - 2.4) / 1.35, 2));
            double f0 = 46 + 26 * Math.Exp(-Math.Pow((t - 2.4) / 1.0, 2));
            double e = 0;
            for (int h = 1; h <= 9; h++) e += Math.Sin(2 * Math.PI * f0 * h * t + h * 0.7) / h * (h % 2 == 0 ? 0.5 : 1.0);
            x[i] = env * e * 0.16;
        }
        var tire = Buf(5.0);
        for (int i = 0; i < tire.Length; i++) tire[i] = Noise();
        Bandpass(tire, 1800, 0.7);
        for (int i = 0; i < tire.Length; i++)
        {
            double t = i / (double)SR;
            tire[i] *= Math.Exp(-Math.Pow((t - 2.4) / 1.1, 2)) * 0.25;
        }
        for (int i = 0; i < x.Length; i++) x[i] += tire[i];
        Lowpass(x, 2600);
        return x;
    }

    static double[] Applause()
    {
        var x = Buf(4.8);
        for (int k = 0; k < 320; k++)
        {
            double t0 = 0.05 + Math.Pow(rng.NextDouble(), 0.7) * 4.4;
            double amp = 0.08 + rng.NextDouble() * 0.3;
            int s = (int)(t0 * SR);
            int len = (int)((0.02 + rng.NextDouble() * 0.03) * SR);
            double bp = 900 + rng.NextDouble() * 1600;
            for (int j = 0; j < len && s + j < x.Length; j++)
            {
                double tt = j / (double)SR;
                double env = Math.Exp(-tt / 0.008);
                x[s + j] += amp * env * (Noise() * 0.6 + Math.Sin(2 * Math.PI * bp * tt) * 0.4);
            }
        }
        var bed = Buf(4.8);
        for (int i = 0; i < bed.Length; i++) bed[i] = Noise();
        Bandpass(bed, 1200, 0.9);
        for (int i = 0; i < bed.Length; i++)
        {
            double t = i / (double)SR;
            bed[i] *= (0.1 + 0.08 * Math.Sin(2 * Math.PI * t * 1.3)) * Math.Min(1, t / 0.4) * Math.Min(1, (4.8 - t) / 0.5);
        }
        for (int i = 0; i < x.Length; i++) x[i] += bed[i];
        return x;
    }

    static double[] Conversation()
    {
        var x = Buf(5.5);
        double[] v1 = { 350, 500, 650, 300 };
        double[] v2 = { 1800, 1200, 1000, 2200 };
        for (int voice = 0; voice < 3; voice++)
        {
            var v = Buf(5.5);
            double t = 0.15 + voice * 0.12;
            double basePitch = 105 + voice * 26;
            while (t < 5.0)
            {
                double dur = 0.13 + rng.NextDouble() * 0.16;
                double gap = 0.06 + rng.NextDouble() * 0.18;
                int vi = rng.Next(4);
                double f1 = v1[vi], f2 = v2[vi];
                int s = (int)(t * SR), len = (int)(dur * SR);
                double pitch = basePitch * (0.9 + rng.NextDouble() * 0.25);
                for (int j = 0; j < len && s + j < v.Length; j++)
                {
                    double tt = j / (double)SR;
                    double env = Math.Sin(Math.PI * j / (double)len);
                    double buzz = Math.Sin(2 * Math.PI * pitch * tt) + 0.6 * Math.Sin(4 * Math.PI * pitch * tt) + 0.35 * Math.Sin(6 * Math.PI * pitch * tt) + 0.2 * Math.Sin(8 * Math.PI * pitch * tt);
                    double form = 0.5 * Math.Sin(2 * Math.PI * f1 * tt) + 0.35 * Math.Sin(2 * Math.PI * f2 * tt);
                    v[s + j] += env * (buzz * 0.5 + form * 0.5);
                }
                t += dur + gap;
            }
            Lowpass(v, 2500);
            for (int i = 0; i < x.Length; i++) x[i] += v[i] * (0.35 - voice * 0.08);
        }
        return x;
    }

    /* ---------------- Suara musik ---------------- */

    static void Pluck(double[] x, double f, int start, double amp, double decay)
    {
        int n = (int)(SR / f);
        if (n < 2) n = 2;
        var buf = new double[n];
        for (int i = 0; i < n; i++) buf[i] = Noise() * 0.5;
        int idx = 0;
        int len = (int)(decay * SR);
        for (int j = 0; j < len && start + j < x.Length; j++)
        {
            double cur = buf[idx];
            double nxt = buf[(idx + 1) % n];
            buf[idx] = 0.996 * 0.5 * (cur + nxt);
            idx = (idx + 1) % n;
            x[start + j] += cur * amp;
        }
    }

    static double[] Guitar()
    {
        var x = Buf(5.5);
        double[] notes = { 82.41, 110.0, 146.83, 196.0, 246.94, 329.63 };
        for (int k = 0; k < 10; k++)
        {
            double f = notes[k % notes.Length];
            Pluck(x, f, (int)((0.35 + k * 0.42) * SR), 0.5, 2.2);
        }
        Lowpass(x, 3800);
        return x;
    }

    static double[] Piano()
    {
        var x = Buf(5.5);
        double[] notes = { 261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63 };
        for (int k = 0; k < notes.Length; k++)
        {
            double f = notes[k];
            int s = (int)((0.3 + k * 0.55) * SR);
            int len = (int)(2.6 * SR);
            for (int j = 0; j < len && s + j < x.Length; j++)
            {
                double tt = j / (double)SR;
                double v = 0;
                for (int h = 1; h <= 9; h++)
                {
                    double fh = f * h * (1 + 0.0004 * h * h);
                    v += Math.Exp(-tt / (1.4 / Math.Sqrt(h))) * Math.Sin(2 * Math.PI * fh * tt) / Math.Pow(h, 1.25);
                }
                double hammer = Math.Exp(-tt / 0.01) * Noise() * 0.15;
                x[s + j] += (v * 0.25 + hammer) * Math.Min(1, j / 40.0);
            }
        }
        return x;
    }

    /* ---------------- Suara hewan (disintesis dengan model formant) ---------------- */

    static double Formant(double fh, double f1, double f2)
    {
        return Math.Exp(-Math.Pow((fh - f1) / 560.0, 2))
             + 0.65 * Math.Exp(-Math.Pow((fh - f2) / 1050.0, 2))
             + 0.06;
    }

    static double[] Rooster()
    {
        var x = Buf(3.2);
        double t = 0.15;
        double[] dur = { 0.18, 0.16, 0.22, 0.78 };
        double[] f0s = { 420, 470, 540, 640 };
        double[] f0e = { 480, 520, 680, 380 };
        for (int k = 0; k < dur.Length; k++)
        {
            int s = (int)(t * SR), len = (int)(dur[k] * SR);
            double ph = 0;
            for (int j = 0; j < len && s + j < x.Length; j++)
            {
                double u = j / (double)len;
                double f0 = f0s[k] + (f0e[k] - f0s[k]) * u;
                ph += 2 * Math.PI * f0 / SR;
                double v = 0;
                for (int h = 1; h <= 12; h++)
                {
                    double fh = h * f0;
                    v += Math.Sin(h * ph) * Formant(fh, 900, 2300) / h;
                }
                double env = Math.Sin(Math.PI * Math.Min(1, u)) * (k == 3 ? 0.9 : 1);
                x[s + j] += v * env * 0.28;
            }
            t += dur[k] + 0.035;
        }
        return x;
    }

    static double[] Cat()
    {
        var x = Buf(2.7);
        double t = 0.15;
        double[] dur = { 0.75, 0.6 };
        for (int k = 0; k < dur.Length; k++)
        {
            int s = (int)(t * SR), len = (int)(dur[k] * SR);
            double ph = 0;
            for (int j = 0; j < len && s + j < x.Length; j++)
            {
                double u = j / (double)len;
                double f0 = 470 + 330 * Math.Sin(Math.PI * Math.Min(1, u * 1.15)) - 130 * u;
                ph += 2 * Math.PI * f0 / SR;
                double f1 = 950 - 430 * u;
                double f2 = 2350 - 1500 * u;
                double v = 0;
                for (int h = 1; h <= 14; h++)
                {
                    double fh = h * f0;
                    v += Math.Sin(h * ph) * Formant(fh, f1, f2) / Math.Sqrt(h);
                }
                double env = Math.Sin(Math.PI * Math.Min(1, u)) * (1 - 0.25 * u);
                x[s + j] += v * env * 0.15;
            }
            t += dur[k] + 0.3;
        }
        Lowpass(x, 5200);
        return x;
    }

    static double[] Dog()
    {
        var x = Buf(2.4);
        double t = 0.1;
        for (int b = 0; b < 3; b++)
        {
            int s = (int)(t * SR), len = (int)(0.16 * SR);
            double ph = 0;
            for (int j = 0; j < len && s + j < x.Length; j++)
            {
                double u = j / (double)len;
                double f0 = 330 - 150 * u;
                ph += 2 * Math.PI * f0 / SR;
                double v = 0;
                for (int h = 1; h <= 12; h++)
                {
                    double fh = h * f0;
                    v += Math.Sin(h * ph) * Formant(fh, 720, 1850) / Math.Sqrt(h);
                }
                double env = Math.Exp(-u * 3.2) * Math.Min(1, u * 18);
                x[s + j] += (v * 0.3 + Noise() * 0.22 * Math.Exp(-u * 6)) * env;
            }
            t += 0.36 + b * 0.04;
        }
        Lowpass(x, 4300);
        return x;
    }

    static double[] Cricket()
    {
        var x = Buf(4.5);
        double t = 0.2;
        while (t < 4.1)
        {
            for (int p = 0; p < 3; p++)
            {
                int s = (int)(t * SR), len = (int)(0.022 * SR);
                for (int j = 0; j < len && s + j < x.Length; j++)
                {
                    double u = j / (double)len;
                    double env = Math.Sin(Math.PI * u);
                    x[s + j] += Math.Sin(2 * Math.PI * 4600 * j / SR) * env * 0.22;
                }
                t += 0.045;
            }
            t += 0.42 + rng.NextDouble() * 0.15;
        }
        return x;
    }

    static double[] Frog()
    {
        var x = Buf(3.4);
        double t = 0.15;
        for (int c = 0; c < 4; c++)
        {
            int s = (int)(t * SR), len = (int)(0.3 * SR);
            double ph = 0;
            for (int j = 0; j < len && s + j < x.Length; j++)
            {
                double u = j / (double)len;
                double f0 = 170 + 30 * Math.Sin(2 * Math.PI * 8 * j / SR);
                ph += 2 * Math.PI * f0 / SR;
                double buzz = Math.Sin(ph) + 0.5 * Math.Sin(2 * ph) + 0.3 * Math.Sin(3 * ph) + 0.2 * Math.Sin(5 * ph);
                double am = 0.5 + 0.5 * Math.Sin(2 * Math.PI * 28 * j / SR);
                double env = Math.Sin(Math.PI * u);
                x[s + j] += buzz * am * env * 0.16;
            }
            t += 0.42;
        }
        Lowpass(x, 1600);
        return x;
    }

    static double[] Whistle()
    {
        var x = Buf(3.2);
        double t = 0.2;
        double[] notes = { 1760, 2093, 2349, 2093, 1760 };
        double[] lens = { 0.28, 0.24, 0.36, 0.26, 0.5 };
        for (int k = 0; k < notes.Length; k++)
        {
            int s = (int)(t * SR), len = (int)(lens[k] * SR);
            double f = notes[k];
            for (int j = 0; j < len && s + j < x.Length; j++)
            {
                double u = j / (double)len;
                double vib = 1 + 0.012 * Math.Sin(2 * Math.PI * 6 * j / SR);
                double glide = k == 0 ? 0.94 + 0.06 * u : (k == notes.Length - 1 ? 1.02 - 0.08 * u : 1);
                double env = Math.Min(1, u * 8) * Math.Min(1, (1 - u) * 6);
                x[s + j] += Math.Sin(2 * Math.PI * f * vib * glide * j / SR) * env * 0.3;
            }
            t += lens[k] + 0.05;
        }
        return x;
    }

    public static string GenAll(string dir)
    {
        rng = new Random(20261223);
        var list = new List<string>();
        string[] ids = { "hujan", "ombak", "angin", "petir", "burung", "bel", "kendaraan", "tepuk", "percakapan", "gitar", "piano", "ayam", "kucing", "anjing", "jangkrik", "katak", "siulan" };
        string[] files = { "hujan.wav", "ombak.wav", "angin.wav", "petir.wav", "kicau-burung.wav", "bel-sekolah.wav", "kendaraan.wav", "tepuk-tangan.wav", "percakapan.wav", "gitar.wav", "piano.wav", "ayam.wav", "kucing.wav", "anjing.wav", "jangkrik.wav", "katak.wav", "siulan.wav" };
        Func<double[]>[] fns = { Rain, Ocean, Wind, Thunder, Birds, Bell, Vehicle, Applause, Conversation, Guitar, Piano, Rooster, Cat, Dog, Cricket, Frog, Whistle };
        for (int k = 0; k < ids.Length; k++)
        {
            var data = fns[k]();
            WriteWav(Path.Combine(dir, files[k]), data);
            list.Add(ids[k] + "|" + files[k] + "|" + (data.Length / (double)SR).ToString("0.00", System.Globalization.CultureInfo.InvariantCulture));
        }
        return string.Join(";", list);
    }
}
'@

Add-Type -TypeDefinition $code -Language CSharp
$manifest = [AudioGen]::GenAll($outDir)
Write-Output "MANIFEST=$manifest"
Get-ChildItem $outDir -Filter *.wav | Sort-Object Name | ForEach-Object { "{0,-22} {1,8} bytes" -f $_.Name, $_.Length }
