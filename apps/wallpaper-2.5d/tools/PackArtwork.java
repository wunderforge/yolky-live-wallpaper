import java.awt.image.BufferedImage;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import javax.imageio.ImageIO;

/** Build-time only. Crop to nonzero alpha plus a one-pixel filtering border. */
public final class PackArtwork {
    public static void main(String[] args) throws Exception {
        Path source = Path.of(args[0]);
        Path output = Files.createDirectories(Path.of(args[1]));
        for (String name : new String[]{"background", "layer-1", "layer-2"}) {
            Files.copy(source.resolve("source/" + name + ".png"), output.resolve(name + ".png"),
                    StandardCopyOption.REPLACE_EXISTING);
        }
        StringBuilder registration = new StringBuilder();
        for (String name : new String[]{"tail", "torso", "ear-left", "ear-right", "head", "blink", "mouth"}) {
            BufferedImage original = ImageIO.read(source.resolve("rig/" + name + ".png").toFile());
            int w = original.getWidth(), h = original.getHeight();
            if (w != 2048 || h != 1152) throw new IllegalArgumentException("Unexpected rig canvas: " + name);
            int left = w, top = h, right = -1, bottom = -1;
            int[] row = new int[w];
            for (int y = 0; y < h; y++) {
                original.getRGB(0, y, w, 1, row, 0, w);
                for (int x = 0; x < w; x++) {
                    if ((row[x] >>> 24) == 0) continue;
                    left = Math.min(left, x);
                    right = Math.max(right, x);
                    top = Math.min(top, y);
                    bottom = Math.max(bottom, y);
                }
            }
            if (right < left) throw new IllegalArgumentException("Empty rig layer: " + name);
            left = Math.max(0, left - 1);
            top = Math.max(0, top - 1);
            right = Math.min(w - 1, right + 1);
            bottom = Math.min(h - 1, bottom + 1);
            BufferedImage crop = original.getSubimage(left, top, right - left + 1, bottom - top + 1);
            Path file = output.resolve(name + ".png");
            if (!ImageIO.write(crop, "png", file.toFile())) throw new IllegalStateException("Missing PNG writer");
            BufferedImage decoded = ImageIO.read(file.toFile());
            int cw = crop.getWidth(), ch = crop.getHeight();
            int[] before = crop.getRGB(0, 0, cw, ch, null, 0, cw);
            int[] after = decoded.getRGB(0, 0, cw, ch, null, 0, cw);
            if (!java.util.Arrays.equals(before, after)) throw new IllegalStateException("Pixel mismatch: " + name);
            registration.append(name).append(' ').append(left).append(' ').append(top).append('\n');
            System.out.printf("%s %dx%d at (%d,%d)%n", name, cw, ch, left, top);
        }
        Files.writeString(output.resolve("registration.txt"), registration);
    }
}
