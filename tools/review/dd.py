import sys,re
def load(f):
    t=open(f).read().split('\n'); d={}; order=[]
    for i in range(0,len(t),2):
        k=t[i].split(' ')[0]; d[k]=(t[i],t[i+1] if i+1<len(t) else ''); order.append(k)
    return d,order
a,_=load(sys.argv[1]); b,o=load(sys.argv[2])
n=0
for k in o:
    if k in a and a[k][1]!=b[k][1]:
        n+=1
        if len(sys.argv)<4 or n<=int(sys.argv[3]):
            print(b[k][0][:260]); print('   OLD'+a[k][1][6:]); print('   NEW'+b[k][1][6:])
print(n,'changed')
