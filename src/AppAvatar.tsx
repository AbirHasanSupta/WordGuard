import { Text, View } from 'react-native';
import { C } from './ui';

const PALETTES = [
  { fg: '#60A5FA', bg: 'rgba(96,165,250,0.16)', bd: 'rgba(96,165,250,0.34)' },
  { fg: '#34D399', bg: 'rgba(52,211,153,0.16)', bd: 'rgba(52,211,153,0.34)' },
  { fg: '#A78BFA', bg: 'rgba(167,139,250,0.16)', bd: 'rgba(167,139,250,0.34)' },
  { fg: '#F472B6', bg: 'rgba(244,114,182,0.16)', bd: 'rgba(244,114,182,0.34)' },
  { fg: '#FBBF24', bg: 'rgba(251,191,36,0.16)', bd: 'rgba(251,191,36,0.34)' },
  { fg: '#38BDF8', bg: 'rgba(56,189,248,0.16)', bd: 'rgba(56,189,248,0.34)' },
  { fg: '#FB7185', bg: 'rgba(251,113,133,0.16)', bd: 'rgba(251,113,133,0.34)' },
];

const hashPkg = (str: string) => {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
};

export function AppAvatar({
  name,
  pkg,
  size = 40,
  enabled = true,
  alertOnly = false,
  showDot = false,
}: {
  name: string;
  pkg: string;
  size?: number;
  enabled?: boolean;
  alertOnly?: boolean;
  showDot?: boolean;
}) {
  const palette = PALETTES[hashPkg(pkg || name) % PALETTES.length];
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  const radius = Math.round(size * 0.32);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: enabled ? palette.bg : C.cardAlt,
        borderWidth: 1,
        borderColor: enabled ? palette.bd : C.line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: enabled ? palette.fg : C.mute,
          fontSize: Math.round(size * 0.42),
          fontWeight: '700',
        }}
      >
        {initial}
      </Text>
      {showDot ? (
        <View
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: 11,
            height: 11,
            borderRadius: 6,
            backgroundColor: !enabled ? C.dim : alertOnly ? C.warn : C.ok,
            borderWidth: 2,
            borderColor: C.card,
          }}
        />
      ) : null}
    </View>
  );
}
