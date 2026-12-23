import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { safeCamera } from './camera';

export type PhotoSource = 'library' | 'camera';

export type PhotoPickResult =
  | { readonly status: 'picked'; readonly base64: string }
  | { readonly status: 'cancelled' }
  /** The user said no to the camera or their photos; only Settings can turn it back on. */
  | { readonly status: 'denied' }
  | { readonly status: 'failed' };

const AVATAR_PX = 512;

/**
 * Safe photo picker (expo-image-picker, Expo Go compatible). Lets the user crop a square, then
 * returns a small JPEG: iPhone photos are large HEIC files that the server doesn't accept.
 * Never throws.
 */
export const safePhotoPicker = {
  cameraSupported(): boolean {
    return safeCamera.getSupport().supported;
  },

  async pickAvatar(source: PhotoSource): Promise<PhotoPickResult> {
    try {
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      };
      // Ask before opening either one. Android 13+ has no photo permission to ask for: its own
      // picker opens and the app only receives the chosen photo.
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) return { status: 'denied' };

      let result: ImagePicker.ImagePickerResult;
      if (source === 'camera') {
        result = await ImagePicker.launchCameraAsync({
          ...options,
          cameraType: ImagePicker.CameraType.front,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync(options);
      }
      const asset = result.canceled ? undefined : result.assets[0];
      if (!asset) return { status: 'cancelled' };

      const context = ImageManipulator.manipulate(asset.uri);
      // Web and some Android croppers ignore the square crop, so enforce it here.
      const side = Math.min(asset.width, asset.height);
      if (side > 0 && asset.width !== asset.height) {
        context.crop({
          originX: Math.round((asset.width - side) / 2),
          originY: Math.round((asset.height - side) / 2),
          width: side,
          height: side,
        });
      }
      context.resize({ width: AVATAR_PX, height: AVATAR_PX });
      const image = await context.renderAsync();
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
      return saved.base64
        ? { status: 'picked', base64: saved.base64.replace(/^data:[^,]*,/, '') }
        : { status: 'failed' };
    } catch {
      return { status: 'failed' };
    }
  },
};
