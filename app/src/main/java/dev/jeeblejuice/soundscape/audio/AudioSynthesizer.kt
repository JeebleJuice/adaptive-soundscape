package dev.jeeblejuice.soundscape.audio

import dev.jeeblejuice.soundscape.model.SoundKind
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.sin
import kotlin.random.Random

/**
 * Creates deterministic offline WAV sources. The generated files are application data, not
 * recordings, and can be replaced with licensed assets without changing the playback model.
 */
class AudioSynthesizer(private val directory: File) {
    private val sampleRate = 22_050
    private val dropletTimes = doubleArrayOf(.45, 1.15, 2.05, 2.82, 3.55)

    @Synchronized fun fileFor(kind: SoundKind): File {
        directory.mkdirs()
        val file = File(directory, "${kind.name.lowercase()}_v3.wav")
        if (!file.exists() || file.length() < 1_000) {
            val temporary = File.createTempFile("sound-", ".wav", directory)
            try {
                writeWav(temporary, kind)
                check(temporary.renameTo(file))
            } finally {
                temporary.delete()
            }
        }
        return file
    }

    private fun writeWav(file: File, kind: SoundKind) {
        val event = kind in setOf(
            SoundKind.DROPS, SoundKind.THUNDER, SoundKind.TUNNEL,
            SoundKind.PASSING_TRAIN, SoundKind.CREAKS, SoundKind.OWL,
            SoundKind.WAVE_BREAK, SoundKind.CERAMIC, SoundKind.STEAM,
        )
        val durationSeconds = if (event) 5 else 23 + kind.ordinal * 2
        val count = sampleRate * durationSeconds
        val overlap = if (event) 0 else sampleRate
        val random = Random(kind.ordinal * 7_919 + 41)
        var smooth = 0.0
        var slow = 0.0
        var mid = 0.0
        val samples = ShortArray(count + overlap) { index ->
            val t = index.toDouble() / sampleRate
            val white = random.nextDouble(-1.0, 1.0)
            smooth = smooth * .92 + white * .08
            slow = slow * .997 + white * .003
            mid = mid * .977 + white * .023
            val value = when (kind) {
                SoundKind.RAIN -> smooth * .78 + white * .18 + mid * .5
                SoundKind.DROPS -> (smooth * 1.55 + mid + white * .16) * dropletTimes.sumOf { pulse(t - it, 38.0) }
                SoundKind.ROOM -> slow * 1.6 + mid * .6
                SoundKind.TRAFFIC -> (slow * 2.8 + mid * .95) * (.2 + .85 * hills(t, 9.3))
                SoundKind.THUNDER -> thunder(t, slow, mid)
                SoundKind.CARRIAGE -> smooth * .32 + sin(2 * PI * 47 * t) * .18 + sin(2 * PI * 94 * t) * .06
                SoundKind.RAILS -> railRhythm(t, smooth)
                SoundKind.WIND -> (slow * 1.5 + mid * .8) * (.45 + .55 * hills(t, 11.7))
                SoundKind.TUNNEL -> tunnel(t, smooth)
                SoundKind.PASSING_TRAIN -> passingTrain(t, smooth)
                SoundKind.FIRE -> fire(t, smooth, slow, mid)
                SoundKind.CABIN_RAIN -> smooth * .46 + mid * .95
                SoundKind.CREAKS -> creak(t)
                SoundKind.OWL -> owl(t)
                SoundKind.SURF -> (slow * 2.2 + mid * 1.2 + smooth * .2) * (.35 + .75 * hills(t, 7.2))
                SoundKind.SHORE_WASH -> (smooth * .65 + white * .12 + mid * .55) * (.25 + .85 * hills(t + 2, 5.9))
                SoundKind.WAVE_BREAK -> arch(t - .12, 3.8) * (slow * 2.2 + mid * 1.5 + smooth * .88 + white * .15)
                SoundKind.MURMUR -> {
                    val babble = .35 + .28 * hills(t, .61) + .23 * hills(t + .23, 1.13) + .17 * hills(t, 2.7)
                    (mid * 1.6 + slow * .9 + (smooth - mid) * .3) * babble
                }
                SoundKind.CERAMIC -> ceramic(t, smooth)
                SoundKind.STEAM -> arch(t - .15, 3.65) * (white * .2 + smooth * .92 + mid * .52) * (.8 + .2 * hills(t, .37))
            }
            val loopEdge = if (event) eventEnvelope(t, durationSeconds.toDouble()) else 1.0
            (value * loopEdge * 18_000).toInt().coerceIn(-32_000, 32_000).toShort()
        }
        BufferedOutputStream(FileOutputStream(file)).use { output ->
            writeHeader(output, count * 2)
            repeat(count) { index ->
                val sample = if (index < overlap) {
                    val blend = index.toDouble() / overlap
                    (samples[count + index] * (1 - blend) + samples[index] * blend).toInt()
                } else samples[index].toInt()
                output.write(sample and 0xff)
                output.write((sample shr 8) and 0xff)
            }
        }
    }

    private fun thunder(t: Double, slow: Double, mid: Double): Double {
        val envelope = pulse(t - .1, .92) + .65 * pulse(t - .72, 1.4) + .25 * pulse(t - 1.65, 1.7)
        return (slow * 6 + mid * 1.7) * envelope
    }

    private fun railRhythm(t: Double, noise: Double): Double {
        val phase = (t * 2.15) % 1.0
        val clack = exp(-42 * phase) + .75 * exp(-42 * ((phase + .51) % 1.0))
        return noise * .24 + clack * .34 - .12
    }

    private fun tunnel(t: Double, noise: Double): Double {
        val d = t - .5
        val envelope = if (d in 0.0..4.0) sin(PI * d / 4.0).coerceAtLeast(0.0) else 0.0
        return envelope * (noise * .45 + sin(2 * PI * 63 * t) * .18)
    }

    private fun passingTrain(t: Double, noise: Double): Double {
        val d = t - .45
        val envelope = if (d in 0.0..4.0) sin(PI * d / 4.0).coerceAtLeast(0.0) else 0.0
        val pitch = 82 - d * 7
        return envelope * (noise * .42 + sin(2 * PI * pitch * d) * .2)
    }

    private fun fire(t: Double, smooth: Double, slow: Double, mid: Double): Double {
        val strength = .3 + .7 * hills(floor(t / .43), 7.9)
        return slow * 1.9 + smooth * .14 + (smooth * .72 + mid * .85) * strength * pulse(t % .43, 30.0)
    }

    private fun ceramic(t: Double, noise: Double): Double {
        val first = t - .25
        val second = t - .63
        return (sin(2 * PI * 1120 * first) * .22 + sin(2 * PI * 1710 * first) * .09 + noise * .6) * pulse(first, 34.0) +
            (sin(2 * PI * 980 * second) * .16 + noise * .45) * pulse(second, 40.0)
    }

    private fun arch(age: Double, duration: Double) = if (age in 0.0..duration) sin(PI * age / duration) else 0.0
    private fun pulse(age: Double, decay: Double) = if (age >= 0) (1 - exp(-age * 130)) * exp(-age * decay) else 0.0
    private fun hills(t: Double, period: Double): Double {
        val swell = .5 + .5 * sin(2 * PI * t / period)
        return swell * swell
    }

    private fun creak(t: Double): Double {
        val d = t - .6
        if (d !in 0.0..2.8) return 0.0
        return sin(2 * PI * (185 - 39 * d) * d) * sin(PI * d / 2.8) * .55
    }

    private fun owl(t: Double): Double {
        fun call(start: Double): Double {
            val d = t - start
            return if (d in 0.0..0.62) sin(2 * PI * (460 + 25 * sin(d * 8)) * d) * sin(PI * d / .62) else 0.0
        }
        return (call(.7) + call(1.55)) * .42
    }

    private fun eventEnvelope(t: Double, duration: Double): Double =
        (t / .08).coerceIn(0.0, 1.0) * ((duration - t) / .2).coerceIn(0.0, 1.0)

    private fun writeHeader(output: BufferedOutputStream, dataSize: Int) {
        fun ascii(value: String) = value.forEach { output.write(it.code) }
        fun le(value: Int, bytes: Int) = repeat(bytes) { shift -> output.write((value shr (8 * shift)) and 0xff) }
        ascii("RIFF"); le(36 + dataSize, 4); ascii("WAVEfmt "); le(16, 4)
        le(1, 2); le(1, 2); le(sampleRate, 4); le(sampleRate * 2, 4); le(2, 2); le(16, 2)
        ascii("data"); le(dataSize, 4)
    }
}
